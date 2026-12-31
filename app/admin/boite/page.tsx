import Form from "next/form";
import Link from "next/link";
import { Archive, ArrowLeft, ChevronDown, FileText, Inbox, LifeBuoy, Mails, MailWarning, Megaphone, Package, Paperclip, PenLine, Search, Send } from "lucide-react";
import AutoRefresh from "../_dashboard/AutoRefresh";
import PageHeader from "../PageHeader";
import FileButton from "./FileButton";
import NewMail from "./NewMail";
import ThreadView from "./ThreadView";
import { getTeam, requireAdmin } from "@/lib/admin";
import { emailEnabled } from "@/lib/email";
import { buildThreads, inboxCategory, mailDate, mailPreview, mailSender, mailTags, mailTitle, orderOfThread, stripGroupFooter, type InboxHeader, type InboxThread } from "@/lib/inbox";
import { getInboxHeaders, getSenders, getThread, syncInbox } from "@/lib/inbox-server";
import { getOrderFiles, storageNames } from "@/lib/order-files";
import { getAllOrders, type AdminOrder } from "@/lib/orders";
import { persoItems } from "@/lib/perso";
import { getComm } from "@/lib/settings";
import { stepMeta, stepOf } from "@/lib/steps";

export const metadata = { title: "Messages" };

// Les dossiers, comme dans Gmail. Les trois derniers rassemblent les avis envoyés par le site.
const boxes = [
  { id: "reception", label: "Réception", icon: Inbox },
  { id: "envoyes", label: "Envoyés", icon: Send },
  { id: "traites", label: "Rangés", icon: Archive },
  { id: "pubs", label: "Pubs", icon: Megaphone },
  { id: "tous", label: "Tous les mails", icon: Mails },
  { id: "commandes", label: "Commandes", icon: Package },
  { id: "demandes", label: "Demandes", icon: FileText },
  { id: "sav", label: "Problèmes", icon: LifeBuoy },
] as const;
type Box = (typeof boxes)[number]["id"];

const notes: Partial<Record<Box, string>> = {
  envoyes: "Les mails écrits d'ici. Ceux envoyés depuis Gmail n'y sont pas.",
  pubs: "Mises de côté toutes seules. Un vrai client s'est glissé ici ? Ouvre son mail et clique sur « Ce n'est pas une pub ».",
};
const LIMIT = 500; // getInboxHeaders s'arrête là

const toSort = (t: InboxThread) => t.unanswered && t.status !== "traité" && t.kind !== "pub";
// Une pub n'est que dans « Pubs » et « Tous les mails ».
function inBox(t: InboxThread, box: Box) {
  if (box === "tous") return true;
  if (box === "pubs" || t.kind === "pub") return box === "pubs" && t.kind === "pub";
  if (box === "reception") return t.status !== "traité";
  if (box === "traites") return t.status === "traité";
  return inboxCategory(t.subject) === box;
}

// Conversations où l'on trouve tous les mots, sans tenir compte des accents.
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function search(headers: InboxHeader[], q: string) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const hit = (m: InboxHeader) => {
    const text = fold([m.contact_name, m.contact_email, m.subject, stripGroupFooter(m.text_body ?? "")].join(" "));
    return words.every((w) => text.includes(w));
  };
  return new Set(headers.filter(hit).map((m) => m.thread_key));
}

// Adresses proposées quand on écrit : celles des clients.
const contacts = (orders: AdminOrder[]) => {
  const names = new Map<string, string>();
  for (const o of orders) if (o.customer_email) names.set(o.customer_email.trim().toLowerCase(), o.customer_name ?? "");
  return [...names].map(([email, name]) => ({ email, name }));
};

const href = (params: Record<string, string>) => {
  const s = String(new URLSearchParams(params));
  return `/admin/boite${s && `?${s}`}`;
};

type Params = { v?: string; c?: string; q?: string; de?: string; a?: string; o?: string };

export default async function InboxPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const { v, c, de, a, o, ...params } = await searchParams;
  const q = String(params.q ?? "").trim().slice(0, 100);
  const writing = v === "nouveau";
  const box: Box = boxes.find((b) => b.id === v)?.id ?? "reception";

  // À chaque ouverture : on va chercher chez Resend les mails arrivés depuis la dernière fois.
  const sync = await syncInbox();
  const allOrders = getAllOrders();
  const [headers, team, comm, orders, senders] = await Promise.all([getInboxHeaders(), getTeam(), getComm(), allOrders, allOrders.then(getSenders)]);
  const threads = buildThreads(headers, senders);
  const found = q ? search(headers, q) : null;
  const shown = found
    ? threads.filter((t) => found.has(t.key))
    : box === "envoyes"
      ? buildThreads(headers.filter((m) => m.direction === "out"), senders)
      : threads.filter((t) => inBox(t, box));
  const current = c && !writing ? threads.find((t) => t.key === c) : undefined;

  // Conversation ouverte : ses mails complets, et la commande dont elle parle avec ce qu'il y a à télécharger.
  const messages = current ? await getThread(current.key) : [];
  const order = current ? orderOfThread(current, orders) : null;
  // Les fichiers déjà joints au mail ne sont pas montrés deux fois.
  const joined = new Set(storageNames(messages.flatMap((m) => m.attachments.map((x) => ({ name: x.filename })))));
  const files = order ? (await getOrderFiles(order.id, order.files)).filter((f) => f.url && !joined.has(f.name)) : [];
  const linked = order && {
    id: order.id,
    name: order.product_name ?? order.details?.split("\n")[0]?.slice(0, 80) ?? "Demande sans titre",
    action: stepMeta[stepOf(order)].action,
    pill: stepMeta[stepOf(order)].pill,
    models: persoItems(order.items).map(({ product, values }) => ({ slug: product.slug, name: product.short, values })),
    files: files.map((f) => ({ name: f.name, url: f.url! })),
  };

  const here: Record<string, string> = q ? { q } : box === "reception" ? {} : { v: box };
  const active = q || writing ? null : box;
  const boxLabel = boxes.find((b) => b.id === box)!.label;
  // Ouvert depuis l'accueil : on y retourne, aussi après avoir rangé le mail.
  const fromHome = de === "accueil";
  const back = fromHome ? "/admin#messages" : href(here);
  const count = (id: Box) => (id === "reception" ? threads.filter(toSort).length : ["commandes", "demandes", "sav"].includes(id) ? threads.filter((t) => toSort(t) && inBox(t, id)).length : 0);
  const note = q ? "" : box === "tous" && headers.length === LIMIT ? `Les ${LIMIT} derniers. Les plus vieux sont dans Gmail.` : notes[box];

  const folders = (
    <ul className="space-y-0.5">
      {boxes.map((b) => (
        <li key={b.id} className={b.id === "commandes" ? "mt-2 border-t border-line pt-2" : ""}>
          <Link
            href={href(b.id === "reception" ? {} : { v: b.id })}
            aria-current={active === b.id ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-[14px] lg:min-h-10 ${active === b.id ? "bg-fg/10 font-medium text-fg" : "text-muted hover:bg-fg/[0.04] hover:text-fg"}`}
          >
            <b.icon size={16} className="shrink-0" aria-hidden />
            <span className="flex-1">{b.label}</span>
            {count(b.id) > 0 && <span className="font-mono text-[12.5px] text-accent">{count(b.id)}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div>
      <AutoRefresh />
      {/* Sur téléphone, un mail ouvert prend tout l'écran */}
      <div className={current ? "max-lg:hidden" : ""}>
        <PageHeader title="Messages" description="Les mails de contact@yris-studio.com">
          <Link href={href({ v: "nouveau" })} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 text-[14px] font-medium text-on-accent hover:brightness-110">
            <PenLine size={16} aria-hidden /> Nouveau message
          </Link>
        </PageHeader>

        {!emailEnabled() && (
          <p className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/5 px-3.5 py-2.5 text-[13px] text-amber-200">
            <MailWarning size={15} className="mt-0.5 shrink-0" aria-hidden />
            Les nouveaux mails n&apos;arrivent pas ici : la clé Resend manque sur ce serveur. Regarde dans Gmail.
          </p>
        )}
        {sync.missed > 0 && (
          <p className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/5 px-3.5 py-2.5 text-[13px] text-amber-200">
            {sync.missed > 1 ? `${sync.missed} mails ne sont pas encore là` : "1 mail n'est pas encore là"} : recharge la page dans une minute, ou regarde dans Gmail.
          </p>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-5 lg:grid-cols-[180px_minmax(0,1fr)]">
        <nav aria-label="Dossiers" className="max-lg:hidden">
          {folders}
        </nav>

        <div>
          <div className={`mb-3 flex gap-2 ${current ? "max-lg:hidden" : ""}`}>
            {/* Téléphone : les dossiers se déplient. La clé referme la liste quand on change de dossier. */}
            <details key={`${active}${c}`} className="group relative shrink-0 lg:hidden">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-line bg-panel px-3.5 text-[14px] font-medium [&::-webkit-details-marker]:hidden">
                {active ? boxLabel : "Dossiers"}
                {active && count(active) > 0 && <span className="font-mono text-[12.5px] text-accent">{count(active)}</span>}
                <ChevronDown size={15} className="text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <nav aria-label="Dossiers" className="absolute left-0 top-full z-20 mt-1.5 w-60 rounded-xl border border-line-strong bg-bg p-1.5 shadow-xl">
                {folders}
              </nav>
            </details>
            <Form action="/admin/boite" className="relative min-w-0 flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                key={q}
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Chercher un mail"
                aria-label="Chercher un mail"
                enterKeyHint="search"
                className="min-h-11 w-full rounded-xl border border-line bg-panel pl-10 pr-3 text-base text-fg outline-none placeholder:text-muted focus:border-accent sm:text-[14px]"
              />
            </Form>
          </div>

          {writing ? (
            <NewMail key={`${a}${o}`} to={String(a ?? "")} subject={String(o ?? "")} contacts={contacts(orders)} />
          ) : current ? (
            <>
              <Link href={back} className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
                <ArrowLeft size={15} aria-hidden /> {fromHome ? "Accueil" : q ? "Résultats" : boxLabel}
              </Link>
              <ThreadView key={current.key} thread={current} who={mailSender(current, order)} messages={messages} team={team.map((m) => m.name)} replies={comm.replies} order={linked} back={back} />
            </>
          ) : (
            <section aria-label={q ? "Résultats" : boxLabel} className="overflow-hidden rounded-2xl border border-line bg-panel">
              {q && (
                <p className="flex items-center justify-between gap-3 border-b border-line pl-4 pr-2 text-[13px] text-muted">
                  <span className="min-w-0 truncate py-2.5">
                    {shown.length || "Aucun"} résultat{shown.length > 1 ? "s" : ""} pour « {q} »
                  </span>
                  <Link href="/admin/boite" className="inline-flex min-h-10 shrink-0 items-center rounded-lg px-2 hover:text-fg">
                    Effacer
                  </Link>
                </p>
              )}
              {note && <p className="border-b border-line px-4 py-2.5 text-[13px] text-muted">{note}</p>}
              {shown.length === 0 ? (
                <div className="grid place-items-center gap-2 px-4 py-14 text-center text-[14px] text-muted">
                  <Inbox size={22} aria-hidden />
                  {q ? "Essaie avec un seul mot, ou l'adresse de la personne." : box === "reception" ? "Tout est trié." : "Rien ici pour le moment."}
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {shown.map((t) => (
                    <Row key={t.key} t={t} who={mailSender(t, orderOfThread(t, orders))} href={href({ ...here, c: t.key })} box={q ? "tous" : box} />
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// Un mail de la liste : sur une ligne comme dans Gmail, sur trois quand l'écran est étroit. En gras : à trier.
function Row({ t, who, href, box }: { t: InboxThread; who: string; href: string; box: Box }) {
  const fresh = toSort(t);
  const done = t.status === "traité";
  const mixed = !["envoyes", "traites", "pubs"].includes(box); // ailleurs, le dossier dit déjà ce qu'est le mail
  const tag = mixed && (done && t.kind !== "pub" ? { label: "Rangé", pill: "bg-fg/10 text-muted" } : mailTags[t.kind]);
  const joined = t.last.attachments.length;
  return (
    <li className="flex items-center hover:bg-fg/[0.03]">
      <Link href={href} className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 px-4 py-3 xl:grid-cols-[168px_minmax(0,1fr)_auto_64px] xl:items-center xl:gap-x-4">
        <span className={`truncate text-[14px] ${fresh ? "font-semibold" : "text-fg/80"}`}>
          {box === "envoyes" ? `À : ${who}` : who}
          {t.count > 1 && <span className="font-normal text-muted"> ({t.count})</span>}
        </span>
        <span className="text-right font-mono text-[12px] text-muted xl:order-last">{mailDate(t.last.received_at)}</span>
        <span className="col-span-2 min-w-0 text-[13.5px] xl:col-span-1 xl:flex xl:items-baseline xl:gap-2">
          <span className={`block truncate xl:max-w-[60%] xl:shrink-0 ${fresh ? "font-medium" : "text-fg/80"}`}>{mailTitle(t.subject)}</span>
          <span className="block min-w-0 truncate text-[13px] text-muted">{mailPreview(t)}</span>
        </span>
        <span className="col-span-2 flex items-center gap-2 text-[12px] empty:hidden max-xl:mt-1 xl:col-span-1 xl:empty:block">
          {tag && <span className={`whitespace-nowrap rounded-md px-1.5 py-0.5 ${tag.pill}`}>{tag.label}</span>}
          {joined > 0 && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted">
              <Paperclip size={12} aria-hidden /> {joined}
              <span className="sr-only"> fichier{joined > 1 ? "s" : ""}</span>
            </span>
          )}
          {t.assignedTo && <span className="whitespace-nowrap text-muted">pour {t.assignedTo}</span>}
        </span>
      </Link>
      {(box === "reception" || box === "traites") && <FileButton threadKey={t.key} subject={mailTitle(t.subject)} done={done} />}
    </li>
  );
}
