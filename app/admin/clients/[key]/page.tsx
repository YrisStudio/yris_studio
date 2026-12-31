import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Briefcase, History, Mail, MapPin, Phone, Repeat, ShoppingBag, StickyNote, UserRound } from "lucide-react";
import ClientForm from "./ClientForm";
import ClientNotes from "./ClientNotes";
import RegularOrders from "./RegularOrders";
import TagEditor from "./TagEditor";
import OrderRow from "../../commandes/OrderRow";
import { requireAdmin } from "@/lib/admin";
import { buildClients, newClient, type RegularOrder } from "@/lib/clients";
import { getAccounts, getClientNotes, getClientRecord } from "@/lib/clients-server";
import { getAllOrders, isLate } from "@/lib/orders";
import { formatPrice, orderRef } from "@/lib/site";
import { stepMeta, stepOf } from "@/lib/steps";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Client" };

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

function Section({ title, icon: Icon, id, flush, children }: { title: string; icon: typeof Mail; id?: string; flush?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 overflow-hidden rounded-lg border border-line bg-panel">
      <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <Icon size={14} className="text-muted" aria-hidden />
        <h2 className="text-[13px] font-medium">{title}</h2>
      </header>
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

export default async function ClientPage({ params }: { params: Promise<{ key: string }> }) {
  await requireAdmin();
  const email = decodeURIComponent((await params).key).trim().toLowerCase();
  const supabase = await createClient();
  // Avec les emails échangés, les signalements SAV et les commandes régulières de cette personne.
  const [allOrders, record, accounts, notes, { data: mails }, { data: reports }, { data: regulars }] = await Promise.all([
    getAllOrders(),
    getClientRecord(email),
    getAccounts(),
    getClientNotes(email),
    supabase.from("inbox_messages").select("id, direction, contact_name, subject, thread_key, received_at").eq("contact_email", email).order("received_at", { ascending: false }).limit(50),
    supabase.from("reports").select("id, category, message, status, created_at").ilike("email", email).order("created_at", { ascending: false }).limit(30),
    supabase.from("recurring_orders").select("id, customer_email, customer_name, customer_company, title, lines, every_months, next_on, active, notes").eq("customer_email", email).order("next_on"),
  ]);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
  const orders = allOrders.filter((o) => o.customer_email?.trim().toLowerCase() === email);
  // Quelqu'un qui a seulement écrit a aussi sa page : on y arrive depuis son message.
  const writer = mails?.length ? { ...newClient(email), name: mails.find((m) => m.contact_name)?.contact_name ?? newClient(email).name } : null;
  const client = buildClients(orders, record ? [record] : [], accounts.filter((a) => a.email === email), regulars ?? []).find((c) => c.email === email) ?? writer;
  if (!client) notFound();

  const timeline = [
    ...orders.map((o) => ({ id: `o-${o.id}`, at: o.created_at, kind: "Commande", dot: "bg-accent", text: `${orderRef(o.id)} · ${o.product_name ?? "Demande sur mesure"} · ${stepMeta[stepOf(o)].action}`, href: `/admin/commandes/${o.id}` })),
    ...(mails ?? []).map((m) => ({ id: `m-${m.id}`, at: m.received_at, kind: m.direction === "in" ? "Email reçu" : "Email envoyé", dot: "bg-sky-400", text: m.subject || "(sans objet)", href: `/admin/boite?c=${encodeURIComponent(m.thread_key)}` })),
    ...(reports ?? []).map((r) => ({ id: `r-${r.id}`, at: r.created_at, kind: "SAV", dot: "bg-red-400", text: `${r.category} · ${String(r.message).slice(0, 90)}`, href: "/admin/sav" })),
    ...notes.map((n) => ({ id: `n-${n.id}`, at: n.created_at, kind: "Note", dot: "bg-amber-400", text: n.body.slice(0, 120), href: null as string | null })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const done = orders.filter((o) => o.status === "terminée");
  const average = done.length ? Math.round(client.spentCents / done.length) : 0;
  const last = orders[0];

  return (
    <div>
      <Link href="/admin/clients" className="mb-3 inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-fg">
        <ArrowLeft size={13} aria-hidden /> Clients
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className={`grid size-11 place-items-center rounded-full text-[16px] font-semibold ${client.isPro ? "bg-sky-400/15 text-sky-300" : "bg-fg/10"}`}>
          {client.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            {client.name}
            {client.isPro && (
              <span className="inline-flex items-center gap-1 rounded bg-sky-400/15 px-1.5 py-0.5 text-[11.5px] font-normal text-sky-300">
                <Briefcase size={11} aria-hidden /> Pro{client.proDiscountPct ? ` · −${client.proDiscountPct} %` : ""}
              </span>
            )}
          </h1>
          <p className="text-[12.5px] text-muted">
            {[client.company, client.email].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      {/* Chiffres */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Commandes", String(client.orders), client.open ? `${client.open} en cours` : "aucune en cours"],
          ["Dépensé", formatPrice(client.spentCents), `${done.length} terminée(s)`],
          ["Panier moyen", done.length ? formatPrice(average) : "—", "commandes terminées"],
          ["Client depuis", client.firstOrder ? dateFmt.format(new Date(client.firstOrder)) : client.accountSince ? dateFmt.format(new Date(client.accountSince)) : "—", client.hasAccount ? "a un compte" : "sans compte"],
        ].map(([k, v, n]) => (
          <div key={k} className="rounded-lg border border-line bg-panel px-3 py-2.5">
            <p className="text-[11.5px] text-muted">{k}</p>
            <p className="mt-0.5 font-mono text-[17px]">{v}</p>
            <p className="text-[11px] text-muted">{n}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <Section title={`Commandes (${orders.length})`} icon={ShoppingBag} flush>
            {orders.length === 0 ? (
              <p className="p-4 text-[13px] text-muted">Pas encore de commande.</p>
            ) : (
              <ul className="divide-y divide-line">
                {orders.map((o) => (
                  <OrderRow key={o.id} order={o} late={isLate(o)} note={orderRef(o.id)} />
                ))}
              </ul>
            )}
          </Section>

          <Section title="Commandes régulières" icon={Repeat} id="regulieres">
            <RegularOrders who={{ email: client.email, name: client.name, company: client.company }} list={(regulars ?? []) as RegularOrder[]} today={today} />
          </Section>

          <Section title="Notes internes" icon={StickyNote}>
            <ClientNotes email={client.email} notes={notes} />
          </Section>

          {/* Historique unifié : commandes, emails, SAV, notes, du plus récent au plus ancien. */}
          <Section title="Historique complet" icon={History}>
            {timeline.length === 0 ? (
              <p className="text-[13px] text-muted">Rien pour l&apos;instant.</p>
            ) : (
              <ol className="space-y-2.5 border-l border-line pl-4">
                {timeline.map((t) => (
                  <li key={t.id} className="relative">
                    <span className={`absolute -left-[21px] top-1.5 size-2 rounded-full ${t.dot}`} aria-hidden />
                    <p className="text-[11.5px] text-muted">
                      <span className="font-medium text-fg/80">{t.kind}</span> · {dateFmt.format(new Date(t.at))}
                    </p>
                    {t.href ? (
                      <Link href={t.href} className="text-[13px] hover:text-accent">
                        {t.text}
                      </Link>
                    ) : (
                      <p className="text-[13px]">{t.text}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>

        <aside className="space-y-4">
          <Section title="Contact" icon={UserRound}>
            <ul className="space-y-1.5 text-[13px]">
              <li>
                <Link href={`/admin/boite?${new URLSearchParams({ v: "nouveau", a: client.email })}`} className="flex items-center gap-2 hover:text-accent">
                  <Mail size={13} className="text-muted" aria-hidden />
                  <span className="truncate">{client.email}</span>
                </Link>
              </li>
              {client.phone && (
                <li>
                  <a href={`tel:${client.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 hover:text-accent">
                    <Phone size={13} className="text-muted" aria-hidden /> {client.phone}
                  </a>
                </li>
              )}
              {last?.city && (
                <li className="flex items-start gap-2">
                  <MapPin size={13} className="mt-0.5 text-muted" aria-hidden />
                  <span>
                    {last.address && (
                      <>
                        {last.address}
                        <br />
                      </>
                    )}
                    {[last.postal_code, last.city].filter(Boolean).join(" ")}
                  </span>
                </li>
              )}
            </ul>
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-1.5 text-[11.5px] text-muted">Étiquettes</p>
              <TagEditor email={client.email} tags={client.tags} />
            </div>
          </Section>

          <Section title="Fiche" icon={Briefcase}>
            <ClientForm
              email={client.email}
              name={record?.name ?? client.name}
              company={client.company}
              phone={client.phone}
              isPro={client.isPro}
              discount={client.proDiscountPct}
            />
          </Section>
        </aside>
      </div>
    </div>
  );
}
