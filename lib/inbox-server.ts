import { resendGet } from "@/lib/email";
import { parseAddress, threadKey, type InboxHeader, type InboxMessage, type Senders } from "@/lib/inbox";
import type { AdminOrder } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

type ResendAttachment = { id: string; filename: string | null; content_type: string; size: number };
type ResendListItem = { id: string; from: string; to: string[]; reply_to?: string[] | null; subject: string | null; created_at: string; message_id?: string };
type ResendEmail = ResendListItem & { text: string | null; html: string | null; headers?: Record<string, string> | null; attachments?: ResendAttachment[] };

const OUR_DOMAIN = "@yris-studio.com";
// missed : mails arrivés chez Resend mais pas encore rangés ici (lecture ratée ou trop d'un coup). On réessaie à l'ouverture suivante.
export type InboxSync = { added: number; missed: number; enabled: boolean };

// Chaque clic dans le gestionnaire redemande la page : on n'interroge Resend qu'une fois toutes les 20 secondes.
const PAUSE = 20_000;
let last = { at: 0, missed: 0 };

// La base refuse le caractère nul et les emojis coupés en deux, qu'on trouve parfois dans des mails mal faits.
const clean = (s: string | null | undefined, max: number) => s?.slice(0, max).replace(/[\0\p{Surrogate}]/gu, "") ?? null;

// Mail sans version texte (souvent une pub) : on en tire une du HTML, pour l'aperçu et l'étiquette.
// Chaque étape ne lit le mail qu'une fois : un mail énorme ou piégé ne doit pas bloquer l'accueil.
const without = (html: string, open: RegExp, close: RegExp) =>
  html
    .split(open)
    .map((part, i) => (i === 0 ? part : close.test(part) ? part.slice(part.search(close)) : ""))
    .join("");
const ACCENTS: Record<string, string> = { acute: "\u0301", grave: "\u0300", circ: "\u0302", uml: "\u0308", cedil: "\u0327" };
const SIGNS: Record<string, string> = { nbsp: " ", zwnj: "", shy: "", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "—", oelig: "œ", euro: "€" };
function entity(raw: string, name: string) {
  if (name[0] === "#") return String.fromCodePoint(Math.min(Number(name.slice(1).replace(/^x/i, "0x")) || 32, 0x10ffff));
  const accent = name.match(/^([a-zA-Z])(acute|grave|circ|uml|cedil)$/);
  return accent ? (accent[1] + ACCENTS[accent[2]]).normalize("NFC") : Object.hasOwn(SIGNS, name) ? SIGNS[name] : raw;
}
const textFromHtml = (html: string | null) =>
  html &&
  without(without(html, /<!--/, /-->/), /<(?:style|script|head)\b/i, /<\/(?:style|script|head)>/i)
    .replace(/<br\b[^<>]*>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^<>]*>|-->/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, entity)
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();

// Nom affiché dans les en-têtes, écrit « =?UTF-8?Q?Am=C3=A9lie?= » quand il a des accents.
const decodeName = (raw: string) =>
  raw.replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=(\s+(?==\?))?/gi, (all, charset, kind, text) => {
    const bytes = /b/i.test(kind) ? Buffer.from(text, "base64") : Buffer.from(text.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_: string, h: string) => String.fromCharCode(parseInt(h, 16))), "latin1");
    try {
      return new TextDecoder(charset).decode(bytes);
    } catch {
      return all;
    }
  });
// Resend ne donne souvent que l'adresse de l'expéditeur : son nom est dans les en-têtes du mail.
function nameOf(email: string, mail: ResendEmail) {
  const headers = new Map(Object.entries(mail.headers ?? {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
  const people = [mail.reply_to?.[0], mail.from, headers.get("reply-to"), headers.get("x-original-from"), headers.get("from")].map((raw) => parseAddress(raw && decodeName(raw)));
  // Le nom écrit à côté de son adresse, sinon celui que le groupe Google a mis devant la nôtre (« 'Amélie' via contact »).
  // Un avis envoyé par le site porte notre nom, pas celui du client.
  const found = people.find((p) => p?.name && p.email === email) ?? people.find((p) => p?.name && p.email.endsWith(OUR_DOMAIN) && !/^'?yris/i.test(p.name));
  return found?.name?.replace(/^'(.+)'$/, "$1") ?? null;
}

async function readMail(id: string) {
  const full = await resendGet<ResendEmail>(`/emails/receiving/${id}`);
  if (!full) return null;
  // Passé par le groupe Google, l'expéditeur devient « X via contact <contact@…> » : le vrai client est dans Reply-To.
  const from = parseAddress(full.from);
  const replyTo = parseAddress(full.reply_to?.[0]);
  // Expéditeur illisible : le mail est gardé quand même, sous un nom qui le dit.
  const contact = (from && !from.email.endsWith(OUR_DOMAIN) ? from : (replyTo ?? from)) ?? { email: "expediteur-inconnu" };
  const subject = clean(full.subject, 500) ?? "";
  return {
    resend_id: full.id,
    direction: "in" as const,
    thread_key: threadKey(contact.email, subject),
    contact_email: contact.email.slice(0, 320),
    contact_name: clean(nameOf(contact.email, full), 200),
    subject,
    text_body: clean(full.text?.trim() ? full.text : textFromHtml(full.html), 200_000),
    html_body: clean(full.html, 1_000_000),
    attachments: (full.attachments ?? []).map((a) => ({ id: a.id, filename: clean(a.filename, 200) || "fichier sans nom", content_type: a.content_type, size: a.size })),
    message_id: full.message_id ?? null,
    received_at: full.created_at,
  };
}

// Récupère chez Resend les mails pas encore rangés dans la base, pubs comprises (24 au plus par ouverture).
// Sans clé Resend, ne fait rien.
export async function syncInbox(): Promise<InboxSync> {
  const enabled = Boolean(process.env.RESEND_API_KEY);
  if (!enabled || Date.now() - last.at < PAUSE) return { added: 0, missed: enabled ? last.missed : 0, enabled };
  const list = await resendGet<{ data: ResendListItem[] }>("/emails/receiving?limit=100");
  if (!list) return { added: 0, missed: last.missed, enabled };

  const supabase = await createClient();
  const ids = list.data.map((m) => m.id);
  const { data: known, error: unread } = ids.length ? await supabase.from("inbox_messages").select("resend_id").in("resend_id", ids) : { data: [], error: null };
  if (unread) {
    console.error("Boîte de réception :", unread.message);
    return { added: 0, missed: last.missed, enabled };
  }
  const seen = new Set((known ?? []).map((k) => k.resend_id));
  const fresh = ids.filter((id) => !seen.has(id));

  // Resend accepte 10 demandes par seconde : par paquets de 8.
  const rows: NonNullable<Awaited<ReturnType<typeof readMail>>>[] = [];
  for (let i = 0; i < Math.min(fresh.length, 24); i += 8) {
    if (i) await new Promise((r) => setTimeout(r, 1000));
    rows.push(...(await Promise.all(fresh.slice(i, i + 8).map(readMail))).filter((r) => r !== null));
  }

  let added = 0;
  if (rows.length) {
    const save = (batch: typeof rows) => supabase.from("inbox_messages").upsert(batch, { onConflict: "resend_id", ignoreDuplicates: true });
    const { error } = await save(rows);
    if (!error) added = rows.length;
    // Un mail refusé par la base ne doit pas bloquer les autres : on les range un par un.
    else
      for (const r of rows) {
        const { error } = await save([r]);
        if (error) console.error("Boîte de réception :", r.resend_id, error.message);
        else added++;
      }
  }
  last = { at: Date.now(), missed: fresh.length - added };
  return { added, missed: last.missed, enabled };
}

// Pour les listes : tout sauf le mail d'origine en HTML.
const HEADER = "id, resend_id, direction, thread_key, contact_email, contact_name, subject, text_body, attachments, message_id, status, assigned_to, author_email, received_at, created_at";

// Les mails, du plus récent au plus ancien. open : seulement ceux qui ne sont pas encore rangés.
export async function getInboxHeaders({ open = false } = {}) {
  const supabase = await createClient();
  const query = supabase.from("inbox_messages").select(HEADER);
  const { data, error } = await (open ? query.neq("status", "traité") : query).order("received_at", { ascending: false }).limit(500);
  if (error) console.error("Boîte de réception :", error.message);
  return (data ?? []) as InboxHeader[];
}

// Adresses classées à la main, gardées dans admin_settings : { ads: […], ok: […] }.
const SENDERS = "mails";
const addresses = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);

// Ce qu'on sait des expéditeurs, pour écarter les pubs sans jamais écarter un client.
export async function getSenders(orders: AdminOrder[]): Promise<Senders> {
  const supabase = await createClient();
  const [written, choices] = await Promise.all([
    supabase.from("inbox_messages").select("contact_email").eq("direction", "out").limit(1000),
    supabase.from("admin_settings").select("value").eq("key", SENDERS).maybeSingle(),
  ]);
  const error = written.error ?? choices.error;
  if (error) console.error("Expéditeurs :", error.message);
  const value = choices.data?.value as { ads?: unknown; ok?: unknown } | undefined;
  return {
    known: new Set([...(written.data ?? []).map((m) => m.contact_email as string), ...orders.flatMap((o) => o.customer_email?.trim().toLowerCase() ?? [])]),
    ads: new Set(addresses(value?.ads)),
    ok: new Set(addresses(value?.ok)),
  };
}

// « C'est une pub » ou non : retenu pour tous les mails de cette adresse, déjà reçus ou à venir.
export async function saveSender(email: string, ad: boolean) {
  const supabase = await createClient();
  const { data, error: unread } = await supabase.from("admin_settings").select("value").eq("key", SENDERS).maybeSingle();
  // Sans avoir pu lire les anciens choix, on n'écrit rien : on les effacerait.
  if (unread) {
    console.error("Expéditeurs :", unread.message);
    return false;
  }
  const old = data?.value as { ads?: unknown; ok?: unknown } | undefined;
  const others = (v: unknown) => addresses(v).filter((x) => x !== email);
  const value = { ads: [...others(old?.ads), ...(ad ? [email] : [])], ok: [...others(old?.ok), ...(ad ? [] : [email])] };
  const { error } = await supabase.from("admin_settings").upsert({ key: SENDERS, value, updated_at: new Date().toISOString() });
  if (error) console.error("Expéditeurs :", error.message);
  return !error;
}

export async function getThread(key: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("inbox_messages").select("*").eq("thread_key", key).order("received_at");
  if (error) console.error("Conversation :", error.message);
  return (data ?? []) as InboxMessage[];
}
