"use server";

import { revalidatePath } from "next/cache";
import { getAssignees, isAdmin } from "@/lib/admin";
import { logActivity } from "@/lib/activity";
import { sendStatusUpdate } from "@/lib/email";
import { realisationUrl } from "@/lib/storage";
import { computeQuote, sanitizeInputs, type QuoteInputs } from "@/lib/pricing";
import { getComm, getTariffs } from "@/lib/settings";
import { formatPrice, orderRef, orderStatuses, type OrderStatus } from "@/lib/site";
import { createClient, getUser } from "@/lib/supabase/server";
import { statusMeta } from "@/lib/orders-meta";

export type ActionState = { status: "idle" | "success" | "error"; message?: string };

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function logEvent(supabase: Supabase, orderId: string, kind: string, body: string) {
  const user = await getUser();
  const { error } = await supabase
    .from("order_events")
    .insert({ order_id: orderId, kind, body: body.slice(0, 4000), author_email: user?.email ?? null });
  if (error) console.error("Historique :", error.message);
}

function refresh(id?: string) {
  revalidatePath("/admin", "layout");
  if (id) revalidatePath(`/admin/commandes/${id}`);
  revalidatePath("/compte");
}

// Envoie au client l'email du statut actuel de sa commande. Renvoie vrai si l'email est parti.
async function mailStatus(supabase: Supabase, id: string) {
  const { data } = await supabase
    .from("orders")
    .select("status, customer_email, customer_name, user_id, final_cents, estimated_cents, photos")
    .eq("id", id)
    .maybeSingle();
  if (!data) return false;
  const cents = data.final_cents ?? data.estimated_cents;
  const comm = await getComm();
  const mailed = await sendStatusUpdate({
    orderId: id,
    to: data.customer_email,
    name: data.customer_name,
    status: data.status,
    priceLabel: cents !== null ? formatPrice(cents) : null,
    hasAccount: Boolean(data.user_id),
    photos: ((data.photos ?? []) as string[]).map(realisationUrl),
    copy: comm.templates[data.status] ?? null,
    reviewUrl: comm.reviewUrl || null,
  });
  if (mailed) await logEvent(supabase, id, "email", `Client prévenu : « ${statusMeta[data.status as OrderStatus]?.label ?? data.status} »`);
  return mailed;
}

// Change le statut. Le client n'est prévenu par email que si on le demande (tell).
export async function setOrderStatus(id: string, status: string, tell: boolean): Promise<ActionState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  if (!(orderStatuses as readonly string[]).includes(status)) return { status: "error", message: "Statut inconnu." };

  const supabase = await createClient();
  const { data: before } = await supabase.from("orders").select("status").eq("id", id).maybeSingle();
  if (!before) return { status: "error", message: "Commande introuvable." };
  if (before.status === status) return { status: "success" };

  const { data, error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    console.error("Statut :", error?.message);
    return { status: "error", message: "Impossible de changer l'étape." };
  }

  const from = statusMeta[before.status as OrderStatus]?.label ?? before.status;
  const to = statusMeta[status as OrderStatus].label;
  await logEvent(supabase, id, "statut", `${from} → ${to}`);
  await logActivity(`a passé la commande en « ${to} »`, orderRef(id), `/admin/commandes/${id}`);
  // Commande terminée : la facture reçoit son numéro définitif (F-2026-0001).
  if (status === "terminée") {
    const { error: invError } = await supabase.rpc("issue_document", { p_order: id, p_kind: "facture" });
    if (invError) console.error("Facture :", invError.message);
  }

  const mailed = tell === true && (await mailStatus(supabase, id));
  refresh(id);
  return { status: "success", message: mailed ? "C'est fait, le client est prévenu." : tell ? "C'est fait, mais l'email n'est pas parti." : "C'est fait, sans email." };
}

// Numéro de devis officiel (D-2026-0001, attribué une seule fois), passage en « Devis envoyé » et email avec le prix.
async function sendQuote(supabase: Supabase, id: string, cents: number): Promise<ActionState> {
  const { data: number, error: numError } = await supabase.rpc("issue_document", { p_order: id, p_kind: "devis" });
  if (numError) console.error("Numéro de devis :", numError.message);
  await logEvent(supabase, id, "devis", `Devis ${number ?? ""} envoyé : ${formatPrice(cents)}`.replace("  ", " "));
  await logActivity(`a envoyé le devis ${number ?? ""} (${formatPrice(cents)})`, orderRef(id), `/admin/commandes/${id}`);
  const res = await setOrderStatus(id, "devis envoyé", false);
  if (res.status === "error") return res;
  const mailed = await mailStatus(supabase, id);
  refresh(id);
  return { status: "success", message: mailed ? "Prix envoyé au client." : "Prix enregistré, mais l'email n'est pas parti." };
}

// Prix donné à la main : l'objet et la livraison, en centimes. send : le client reçoit le prix par email.
export async function savePrice(id: string, pieceCents: number, shippingCents: number, send: boolean): Promise<ActionState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const ok = (n: number) => Number.isInteger(n) && n >= 0 && n <= 10_000_000;
  if (!ok(pieceCents) || !ok(shippingCents) || pieceCents + shippingCents === 0) return { status: "error", message: "Prix invalide. Exemple : 24,90" };

  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("product_name, quantity, status, payment").eq("id", id).maybeSingle();
  if (!order) return { status: "error", message: "Commande introuvable." };
  if (order.payment === "payée") return { status: "error", message: "Déjà payée en ligne : le prix ne change plus." };
  if (send && !["reçue", "devis envoyé"].includes(order.status)) return { status: "error", message: "Cette commande est déjà lancée." };
  const total = pieceCents + shippingCents;
  const name = `${order.product_name ?? "Pièce imprimée en 3D"}${order.quantity > 1 ? ` (× ${order.quantity})` : ""}`;
  const { error } = await supabase
    .from("orders")
    .update({
      final_cents: total,
      lines: [{ label: name, qty: 1, unit_cents: pieceCents }, ...(shippingCents ? [{ label: "Livraison", qty: 1, unit_cents: shippingCents }] : [])],
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) {
    console.error("Prix :", error.message);
    return { status: "error", message: "Impossible d'enregistrer le prix." };
  }
  if (send) return sendQuote(supabase, id, total);
  await logEvent(supabase, id, "devis", `Prix enregistré : ${formatPrice(total)}`);
  refresh(id);
  return { status: "success", message: "Prix enregistré, sans email." };
}

// Priorité et date promise.
export async function updateOrderMeta(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const priority = formData.get("priority") === "urgente" ? "urgente" : "normale";
  const due = String(formData.get("due_date") ?? "");
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { status: "error", message: "Date invalide." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({ priority, due_date: due || null, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    console.error("Commande :", error.message);
    return { status: "error", message: "Impossible d'enregistrer." };
  }
  refresh(id);
  return { status: "success", message: "Enregistré" };
}

// Note interne (jamais visible par le client).
export async function addOrderNote(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const body = String(formData.get("note") ?? "").trim();
  if (!body) return { status: "error", message: "Écrivez la note." };
  const supabase = await createClient();
  await logEvent(supabase, id, "note", body);
  refresh(id);
  return { status: "success", message: "Note ajoutée" };
}

// Enregistre le devis calculé (et l'envoie au client si demandé). Le calcul est refait ici,
// avec les tarifs enregistrés : le navigateur ne fait que proposer les valeurs saisies.
export async function saveQuote(id: string, raw: Partial<QuoteInputs>, send: boolean): Promise<ActionState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const inputs = sanitizeInputs(raw);
  const quote = computeQuote(inputs, await getTariffs());

  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({
      quote_inputs: inputs,
      lines: quote.lines,
      final_cents: quote.totalCents,
      material: inputs.material,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) {
    console.error("Devis :", error.message);
    return { status: "error", message: "Impossible d'enregistrer le devis." };
  }

  if (!send) {
    await logEvent(supabase, id, "devis", `Devis calculé : ${formatPrice(quote.totalCents)}`);
    refresh(id);
    return { status: "success", message: "Devis enregistré" };
  }

  return sendQuote(supabase, id, quote.totalCents);
}

// Confie la commande à un membre de l'équipe (ou à personne) et le note dans l'historique.
export async function assignOrder(id: string, who: string): Promise<ActionState> {
  if (!(await isAdmin())) return { status: "error", message: "Accès refusé." };
  const assignee = who ? ((await getAssignees()).includes(who) ? who : undefined) : null;
  if (assignee === undefined) return { status: "error", message: "Personne inconnue dans l'équipe." };
  const supabase = await createClient();
  const { error } = await supabase.from("orders").update({ assigned_to: assignee }).eq("id", id);
  if (error) {
    console.error("Assignation :", error.message);
    return { status: "error", message: "Impossible d'assigner la commande." };
  }
  await logEvent(supabase, id, "note", assignee ? `Confiée à ${assignee}` : "Plus assignée");
  await logActivity(assignee ? `a confié la commande à ${assignee}` : "a retiré l'assignation de la commande", orderRef(id), `/admin/commandes/${id}`);
  refresh(id);
  revalidatePath("/admin/todo");
  return { status: "success" };
}
