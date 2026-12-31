"use server";

import { revalidatePath } from "next/cache";
import { getTeam, isAdmin } from "@/lib/admin";
import { sendInboxReply } from "@/lib/email";
import { inboxStatuses, parseAddress, threadKey } from "@/lib/inbox";
import { getThread, saveSender } from "@/lib/inbox-server";
import { createClient, getUser } from "@/lib/supabase/server";

export type InboxState = { status: "idle" | "success" | "error"; message?: string };

export async function setThreadStatus(key: string, status: string): Promise<InboxState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  if (!(inboxStatuses as readonly string[]).includes(status)) return { status: "error", message: "Statut inconnu." };
  const supabase = await createClient();
  const { error } = await supabase.from("inbox_messages").update({ status }).eq("thread_key", key);
  if (error) return { status: "error", message: "Impossible de changer le statut." };
  revalidatePath("/admin", "layout");
  return { status: "success" };
}

export async function assignThread(key: string, who: string): Promise<InboxState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const value = (await getTeam()).some((m) => m.name === who) ? who : null;
  const supabase = await createClient();
  const { error } = await supabase.from("inbox_messages").update({ assigned_to: value }).eq("thread_key", key);
  if (error) return { status: "error", message: "Impossible d'assigner." };
  revalidatePath("/admin/boite");
  return { status: "success" };
}

// « C'est une pub » ou « Ce n'est pas une pub ».
export async function markSender(key: string, ad: boolean): Promise<InboxState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const [first] = await getThread(key);
  if (!first) return { status: "error", message: "Conversation introuvable." };
  if (!(await saveSender(first.contact_email, ad === true))) return { status: "error", message: "Impossible d'enregistrer. Réessaie dans une minute." };
  revalidatePath("/admin", "layout");
  return { status: "success" };
}

// Garde une copie du mail envoyé dans sa conversation, qui attend maintenant une réponse.
type Sent = { thread_key: string; contact_email: string; contact_name: string | null; subject: string; text_body: string; assigned_to: string | null };
async function keepSent(id: string, mail: Sent) {
  const user = await getUser();
  const supabase = await createClient();
  const { error } = await supabase.from("inbox_messages").insert({ ...mail, resend_id: `out-${id}`, direction: "out", status: "en cours", author_email: user?.email ?? null });
  if (error) console.error("Mail envoyé, copie non gardée :", error.message);
  await supabase.from("inbox_messages").update({ status: "en cours" }).eq("thread_key", mail.thread_key);
  revalidatePath("/admin", "layout");
}

// Écrit à quelqu'un, au nom de contact@. Le mail est gardé dans « Envoyés ».
export async function sendNewMail(rawTo: string, rawSubject: string, raw: string): Promise<InboxState & { sent?: { to: string; key: string } }> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const { email: to, name } = parseAddress(rawTo) ?? {};
  const subject = rawSubject.replace(/\s+/g, " ").trim().slice(0, 200);
  const text = raw.trim().slice(0, 20000);
  if (!to || to.length > 254) return { status: "error", message: "Cette adresse n'est pas bonne. Exemple : prenom@gmail.com" };
  if (!subject) return { status: "error", message: "Ajoute un objet." };
  if (!text) return { status: "error", message: "Le message est vide." };
  const id = await sendInboxReply({ to, subject, text, inReplyTo: null, key: `nouveau-${to}-${subject}-${text}` });
  if (!id) return { status: "error", message: "Ton mail n'est PAS parti. Ton texte est toujours là : réessaie dans une minute." };
  const key = threadKey(to, subject);
  await keepSent(id, { thread_key: key, contact_email: to, contact_name: name ?? null, subject, text_body: text, assigned_to: null });
  return { status: "success", sent: { to, key } };
}

// Répond au client (au nom de contact@) et garde la réponse dans la conversation.
export async function replyThread(key: string, raw: string): Promise<InboxState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const text = raw.trim().slice(0, 20000);
  if (!text) return { status: "error", message: "Le message est vide." };
  const messages = await getThread(key);
  // Le dernier mail reçu, ou le nôtre si la personne n'a pas encore répondu.
  const last = [...messages].reverse().find((m) => m.direction === "in") ?? messages.at(-1);
  if (!last) return { status: "error", message: "Conversation introuvable." };

  const subject = /^re\s*:/i.test(last.subject) ? last.subject : `Re: ${last.subject || "votre message"}`;
  const id = await sendInboxReply({
    to: last.contact_email,
    subject,
    text,
    inReplyTo: last.message_id,
    key: `reponse-${last.id}-${text}`,
  });
  if (!id) return { status: "error", message: "Ta réponse n'est PAS partie. Ton texte est toujours là : réessaie dans une minute." };

  await keepSent(id, { thread_key: key, contact_email: last.contact_email, contact_name: last.contact_name, subject, text_body: text, assigned_to: last.assigned_to });
  return { status: "success", message: "Réponse envoyée" };
}
