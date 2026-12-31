// Boîte de réception : types et calculs sans dépendance serveur (utilisés aussi dans le navigateur).
import type { AdminOrder } from "@/lib/orders";
import { shortDay } from "@/lib/site";
import { stepOf } from "@/lib/steps";

export const inboxStatuses = ["nouveau", "en cours", "traité"] as const;
export type InboxStatus = (typeof inboxStatuses)[number];

export type InboxMessage = {
  id: string;
  resend_id: string | null;
  direction: "in" | "out";
  thread_key: string;
  contact_email: string;
  contact_name: string | null;
  subject: string;
  text_body: string | null;
  html_body: string | null;
  attachments: { id: string; filename: string; content_type: string; size: number }[];
  message_id: string | null;
  status: InboxStatus;
  assigned_to: string | null;
  author_email: string | null;
  received_at: string;
  created_at: string;
};
// Le même sans le mail d'origine en HTML (parfois très lourd), pour les listes.
export type InboxHeader = Omit<InboxMessage, "html_body">;

export type InboxThread = {
  key: string;
  contactEmail: string;
  contactName: string | null;
  subject: string;
  last: InboxHeader;
  count: number;
  status: InboxStatus;
  assignedTo: string | null;
  unanswered: boolean; // le dernier message vient du client
  kind: MailKind;
};

// Ce qu'on sait des expéditeurs. known : on leur a déjà écrit, ou ils ont une commande.
// ads et ok : classés à la main (« C'est une pub », « Ce n'est pas une pub »).
export type Senders = { known: Set<string>; ads: Set<string>; ok: Set<string> };

// « Re: Tr: Devis » → « devis » : un même sujet = une même conversation.
export const normalizeSubject = (s: string) =>
  s
    .replace(/^\s*((re|tr|fw|fwd|réf|ref)\s*(\[\d+\])?\s*:\s*)+/i, "")
    .trim()
    .toLowerCase() || "(sans objet)";

export const threadKey = (contact: string, subject: string) => `${contact.toLowerCase()}|${normalizeSubject(subject)}`.slice(0, 400);

// « Jean Dupont <jean@ex.fr> » → { name, email }.
export function parseAddress(raw: string | null | undefined): { name: string | null; email: string } | null {
  if (!raw) return null;
  const m = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  const email = (m ? m[2] : raw).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const name = m?.[1]?.replace(/\s+via\s+.+$/i, "").trim() || null;
  return { name, email };
}

// Regroupe les messages en conversations, la plus récente d'abord.
export function buildThreads(messages: InboxHeader[], senders: Senders): InboxThread[] {
  const map = new Map<string, InboxHeader[]>();
  for (const m of messages) map.set(m.thread_key, [...(map.get(m.thread_key) ?? []), m]);
  return [...map.entries()]
    .map(([key, list]) => {
      list.sort((a, b) => a.received_at.localeCompare(b.received_at));
      const last = list[list.length - 1];
      const firstIn = list.find((m) => m.direction === "in") ?? list[0];
      const thread = {
        key,
        contactEmail: last.contact_email,
        contactName: list.map((m) => m.contact_name).filter(Boolean).pop() ?? null,
        subject: firstIn.subject || "(sans objet)",
        last,
        count: list.length,
        status: last.status,
        assignedTo: last.assigned_to,
        unanswered: last.direction === "in",
      };
      return { ...thread, kind: mailKind(thread, senders) };
    })
    .sort((a, b) => b.last.received_at.localeCompare(a.last.received_at));
}

// Rangement automatique d'après l'objet : les mails envoyés par le site ont toujours le même début.
export function inboxCategory(subject: string): "commandes" | "demandes" | "sav" | "messages" {
  const s = subject.replace(/^\s*\[pro\]\s*/i, "");
  if (/^(commande payée|commande boutique|commander un article)\b/i.test(s)) return "commandes";
  if (/^(demander une pièce|proposer un projet)\b/i.test(s)) return "demandes";
  if (/^signalement\b/i.test(s)) return "sav";
  return "messages";
}

// Pied de page ajouté par le groupe Google contact@ : inutile à l'écran.
export function stripGroupFooter(text: string) {
  const i = text.search(/You received this message because you are subscribed|To unsubscribe from this group/i);
  return i < 0 ? text.trim() : text.slice(0, i).trim().replace(/(^|\n)--$/, "").trim();
}

// Sépare le message de l'historique cité en dessous (« Le … a écrit : », « On … wrote: », lignes « > »).
export function splitQuote(text: string) {
  const m = text.match(/\n[^\S\n]*(Le .{5,200}a écrit\s?:|On .{5,200}wrote:|-{2,}\s*Original Message|De\s?: .+\n(Envoyé|Date)\s?:)/i);
  const idx = m?.index ?? text.search(/\n>/);
  return idx > 0 ? { body: text.slice(0, idx).trim(), quote: text.slice(idx).trim() } : { body: text.trim(), quote: "" };
}

const REF = /#([0-9A-F]{8})\b/i;
const textOf = (t: Pick<InboxThread, "last">) => splitQuote(stripGroupFooter(t.last.text_body ?? "")).body;

// Un envoi en masse propose toujours de ne plus en recevoir.
const BULK =
  /unsubscribe|\bopt[- ]?out\b|no longer (wish|want) to (receive|hear)|d[ée]sabonn|d[ée]sinscri|vous ne (souhaitez|voulez|d[ée]sirez) plus (en )?(recevoir|[êe]tre contact)|ne plus (recevoir (nos|mes|ces|cette|d)|[êe]tre contact)/i;
// Quelqu'un qui nous le demande, lui, l'écrit dans une phrase (« merci de me désinscrire ») ou n'écrit qu'un mot.
const ASKS_US = /\bme d[ée]s(abonn|inscri)|\b[Dd][ée]s(abonn|inscri)\w*[- ]moi\b|\b[Jj]e\b[^.\n]{0,40}d[ée]s(abonn|inscri)/;
const looksLikeAd = (text: string) => text.length > 40 && BULK.test(text) && !ASKS_US.test(text);

// Ce qu'est un mail, pour son étiquette et son dossier. Une pub va dans « Pubs », sans jamais être effacée.
export type MailKind = "repondu" | "commande" | "demande" | "probleme" | "nous" | "pub" | "auto" | "client";
function mailKind(t: Omit<InboxThread, "kind">, { known, ads, ok }: Senders): MailKind {
  if (!t.unanswered) return "repondu";
  // Avis automatique du site, avec le numéro de la commande. Une réponse du client (« Re: … ») n'en est pas un.
  const category = inboxCategory(t.last.subject);
  if (category === "sav") return "probleme";
  if (category !== "messages" && REF.test(t.last.subject)) return category === "demandes" ? "demande" : "commande";
  if (t.contactEmail.endsWith("@yris-studio.com")) return "nous";
  // Le choix fait à la main d'abord. Ensuite, quelqu'un qu'on connaît n'est jamais pris pour une pub.
  if (ads.has(t.contactEmail)) return "pub";
  if (!ok.has(t.contactEmail) && !known.has(t.contactEmail) && looksLikeAd(textOf(t))) return "pub";
  // Adresse à laquelle on ne peut pas répondre, ou expéditeur illisible.
  if (!t.contactEmail.includes("@") || /(^|[._+-])(no-?_?reply|ne-?pas-?repondre|do-?not-?reply|newsletters?|notifications?|mailer-daemon)([._+-]|$)/i.test(t.contactEmail.split("@")[0])) return "auto";
  return "client";
}
export const mailTags: Record<MailKind, { label: string; pill: string }> = {
  client: { label: "À répondre", pill: "bg-red-400/15 text-red-300" },
  commande: { label: "Nouvelle commande", pill: "bg-accent/15 text-accent" },
  demande: { label: "Demande de devis", pill: "bg-accent/15 text-accent" },
  probleme: { label: "Problème client", pill: "bg-red-400/15 text-red-300" },
  pub: { label: "Pub", pill: "bg-fg/10 text-muted" },
  auto: { label: "Mail automatique", pill: "bg-fg/10 text-muted" },
  nous: { label: "Envoyé par Yris", pill: "bg-fg/10 text-muted" },
  repondu: { label: "Tu as répondu", pill: "bg-sky-400/15 text-sky-300" },
};

// Début du message sur une ligne. Pour un avis du site : ce que le client a écrit, sans l'en-tête (nom, adresse…).
export function mailPreview(t: InboxThread, max = 140) {
  const text = textOf(t);
  const body = ["commande", "demande", "probleme"].includes(t.kind) ? text.split(/\n\s*\n/).slice(1).join(" ") || text : text;
  // Sans les liens à rallonge des pubs ni leurs caractères invisibles.
  return body.replace(/https?:\/\/\S+/g, "(lien)").replace(/[\u00ad\u034f\u200b\u200c\u200e\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}
// Titre court, l'étiquette et le nom du client étant déjà affichés :
// « Demander une pièce #A1B2C3D4 : Porte-clés » → « Porte-clés », « Commande payée #A1B2C3D4 : Alix (45 €) » → « Commande payée (45 €) ».
export function mailTitle(subject: string) {
  if (inboxCategory(subject) === "messages") return subject;
  const paid = subject.match(/(commande (?:payée|boutique)).*(\([^()]+\))$/i);
  if (paid) return `${paid[1]} ${paid[2]}`;
  return subject.match(/#[0-9A-F]{8}\s*:\s*(.+)/i)?.[1] ?? subject.match(/^signalement\s*\((.+?)\)/i)?.[1] ?? subject;
}
// Qui a écrit : le nom du mail, sinon celui de sa commande ou de l'avis du site, sinon l'adresse.
export function mailSender(t: InboxThread, order: AdminOrder | null) {
  if (!t.contactEmail.includes("@")) return "Expéditeur inconnu";
  const ordered = order?.customer_email?.trim().toLowerCase() === t.contactEmail ? order.customer_name : null;
  const noted = inboxCategory(t.last.subject) !== "messages" ? t.last.text_body?.match(/^Nom : (.+)$/m)?.[1] : null;
  return t.contactName || ordered || noted || t.contactEmail;
}

// La commande dont parle un mail : son numéro dans l'objet, sinon la commande en cours de la personne, sinon sa dernière.
export function orderOfThread(t: Pick<InboxThread, "subject" | "contactEmail">, orders: AdminOrder[]): AdminOrder | null {
  const ref = t.subject.match(REF)?.[1].toLowerCase();
  if (ref) return orders.find((o) => o.id.startsWith(ref)) ?? null;
  const theirs = orders.filter((o) => o.customer_email?.trim().toLowerCase() === t.contactEmail);
  return theirs.find((o) => !["fini", "annulee"].includes(stepOf(o))) ?? theirs[0] ?? null;
}

// Pièces jointes qu'on peut ouvrir d'ici : fichiers 3D, photos, PDF. Le reste s'ouvre dans Gmail, qui cherche les virus.
export const openableFile = (name: string) => /\.(stl|3mf|obj|step|stp|jpe?g|png|gif|heic|webp|pdf)$/i.test(name);

// Aujourd'hui : l'heure. Avant : le jour.
const TZ = "Europe/Paris";
const dayKey = new Intl.DateTimeFormat("fr-CA", { timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const mailDate = (iso: string) => {
  const d = new Date(iso);
  return dayKey.format(d) === dayKey.format(new Date()) ? timeFmt.format(d) : shortDay(iso);
};
