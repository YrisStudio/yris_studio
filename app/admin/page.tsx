import Link from "next/link";
import {
  CalendarClock,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CheckSquare,
  Cylinder,
  FileText,
  Inbox,
  LifeBuoy,
  Printer,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import RevenueChart from "./_dashboard/RevenueChart";
import { getStatsResetAt, requireAdmin } from "@/lib/admin";
import { formatHours, hoursUntilMaintenance, planPrinter } from "@/lib/atelier";
import { getPrintJobs, getPrinters } from "@/lib/atelier-server";
import { sanitizeFinance, urssafPeriods } from "@/lib/finance";
import { change, monthlyRevenue, paidOrders, periodRange, periodStats } from "@/lib/dashboard";
import { getAllOrders, isLate, type OrderEvent } from "@/lib/orders";
import { eventLabel } from "@/lib/orders-meta";
import { isLow } from "@/lib/stock";
import { getConsumables, getStock } from "@/lib/stock-server";
import { formatPrice, orderRef } from "@/lib/site";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata = { title: "Tableau de bord" };

const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
const rtf = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

function ago(iso: string, now: Date) {
  const s = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  if (Math.abs(s) < 60) return "à l'instant";
  if (Math.abs(s) < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (Math.abs(s) < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}

type Todo = { href: string; icon: LucideIcon; label: string; value: number; note?: string; tone: "alert" | "warn" | "calm" };

export default async function AdminHome() {
  await requireAdmin();
  const supabase = await createClient();
  const now = new Date();
  const [user, orders, resetAt, printers, jobs, spools, consumables, reportsRes, todosRes, eventsRes] = await Promise.all([
    getUser(),
    getAllOrders(),
    getStatsResetAt(),
    getPrinters(),
    getPrintJobs(),
    getStock(),
    getConsumables(),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "nouveau"),
    supabase.from("admin_todos").select("id", { count: "exact", head: true }).eq("done", false).eq("priority", 1),
    supabase.from("order_events").select("*").order("created_at", { ascending: false }).limit(5),
  ]);

  // Le mois en cours, comparé au mois dernier à la même date.
  const paid = paidOrders(orders, resetAt);
  const r = periodRange("mois", now);
  const cur = periodStats(orders, paid, r.start, r.end);
  const prev = periodStats(orders, paid, r.prevStart, r.prevEnd);
  const pipeline = orders.filter((o) => o.status !== "terminée" && o.status !== "annulée").reduce((n, o) => n + (o.final_cents ?? o.estimated_cents ?? 0), 0);
  const figures = [
    { label: "Ventes du mois", value: formatPrice(cur.revenue), change: change(cur.revenue, prev.revenue) },
    { label: "Nouvelles commandes", value: String(cur.newOrders), change: change(cur.newOrders, prev.newOrders) },
    { label: "En cours", value: formatPrice(pipeline), change: null },
  ];

  // À faire aujourd'hui.
  const running = jobs.active.filter((j) => j.status === "en cours");
  const queuedHours = jobs.active.filter((j) => j.status === "à faire").reduce((n, j) => n + Number(j.hours) * j.quantity, 0);
  const nextEnd = running
    .map((j) => planPrinter(jobs.active.filter((x) => x.printer_id === j.printer_id), now).get(j.id)?.end)
    .filter(Boolean)
    .sort((a, b) => a!.getTime() - b!.getTime())[0];
  const lowStock = spools.filter(isLow).length + consumables.filter((c) => Number(c.quantity) <= Number(c.alert_quantity)).length;
  const maintenance = printers.filter((p) => hoursUntilMaintenance(p) <= 0).length;
  const late = orders.filter((o) => isLate(o)).length;

  // Rappels : déclaration URSSAF qui approche, commandes récurrentes à créer.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(now);
  const [{ data: financeRow }, { count: recurringDue }] = await Promise.all([
    supabase.from("admin_settings").select("value").eq("key", "finance").maybeSingle(),
    supabase.from("recurring_orders").select("id", { count: "exact", head: true }).eq("active", true).lte("next_on", today),
  ]);
  const urssaf = urssafPeriods(now, sanitizeFinance(financeRow?.value).urssafPeriod).previous;
  const urssafDays = Math.ceil((urssaf.due.getTime() - now.getTime()) / 86_400_000);

  const todo: Todo[] = [
    { href: "/admin/commandes", icon: Inbox, label: "Nouvelles demandes", value: orders.filter((o) => o.status === "reçue").length, note: "à chiffrer", tone: "alert" },
    { href: "/admin/commandes", icon: FileText, label: "Devis en attente", value: orders.filter((o) => o.status === "devis envoyé").length, note: "réponse du client", tone: "calm" },
    { href: "/admin/commandes", icon: CalendarClock, label: "En retard", value: late, note: "date promise dépassée", tone: "alert" },
    {
      href: "/admin/atelier",
      icon: Printer,
      label: "Impressions",
      value: running.length,
      note: running.length ? `en cours · fin ~ ${timeFmt.format(nextEnd ?? now)}` : queuedHours ? `${formatHours(queuedHours)} en file` : "file vide",
      tone: "calm",
    },
    { href: "/admin/sav", icon: LifeBuoy, label: "SAV", value: reportsRes.count ?? 0, note: "à traiter", tone: "alert" },
    { href: "/admin/stock", icon: Cylinder, label: "Stock", value: lowStock, note: "à racheter", tone: "warn" },
    { href: "/admin/atelier", icon: Wrench, label: "Maintenance", value: maintenance, note: "imprimante(s) à entretenir", tone: "warn" },
    { href: "/admin/todo", icon: CheckSquare, label: "Tâches urgentes", value: todosRes.count ?? 0, note: "dans la to-do", tone: "calm" },
    { href: "/admin/recurrentes", icon: CalendarClock, label: "Récurrentes", value: recurringDue ?? 0, note: "commande(s) pro à créer", tone: "warn" },
    {
      href: "/admin/finances",
      icon: FileText,
      label: "URSSAF",
      value: urssafDays >= 0 && urssafDays <= 10 ? 1 : 0,
      note: `déclarer ${urssaf.label} avant le ${urssaf.due.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`,
      tone: "warn",
    },
  ];
  const attention = todo.filter((t) => t.value > 0);

  const events = (eventsRes.data ?? []) as OrderEvent[];
  const firstName = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ?? user?.email?.split(/[.@]/)[0] ?? "";
  const hour = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: "Europe/Paris" }).format(now));

  return (
    <div className="mx-auto max-w-[960px] space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-[22px]">
          {hour < 18 ? "Bonjour" : "Bonsoir"}
          {firstName && ` ${firstName.charAt(0).toUpperCase()}${firstName.slice(1)}`}
        </h1>
        <p className="mt-0.5 text-[13px] text-muted first-letter:uppercase">{dayFmt.format(now)}</p>
      </div>

      {/* À faire : seulement ce qui demande une action */}
      {attention.length ? (
        <section aria-label="À faire" className="overflow-hidden rounded-xl border border-line bg-panel">
          <h2 className="border-b border-line px-4 py-2.5 text-[13px] font-medium">À faire</h2>
          <ul className="divide-y divide-line">
            {attention.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="flex items-center gap-3 px-4 py-3 transition hover:bg-fg/[0.03]">
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                      t.tone === "alert" ? "bg-red-400/10 text-red-300" : t.tone === "warn" ? "bg-amber-400/10 text-amber-300" : "bg-fg/[0.06] text-fg/80"
                    }`}
                  >
                    <t.icon size={15} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px]">{t.label}</span>
                    <span className="block truncate text-[12px] text-muted">{t.note}</span>
                  </span>
                  <span className="font-mono text-[17px] tabular-nums">{t.value}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="flex items-center gap-2.5 rounded-xl border border-line bg-panel px-4 py-3.5 text-[13.5px]">
          <CheckCircle2 size={17} className="text-accent" aria-hidden />
          Rien d&apos;urgent, tout roule.
        </p>
      )}

      {/* Trois chiffres du mois */}
      <section aria-label="Ce mois-ci" className="grid grid-cols-3 gap-2 sm:gap-3">
        {figures.map((f) => (
          <div key={f.label} className="rounded-xl border border-line bg-panel px-3 py-3 sm:px-4">
            <p className="truncate text-[11.5px] text-muted">{f.label}</p>
            <p className="mt-1.5 truncate font-mono text-[18px] leading-none sm:text-[22px]">{f.value}</p>
            {f.change !== null && (
              <p className={`mt-1.5 flex items-center gap-0.5 font-mono text-[11px] ${f.change > 0 ? "text-accent" : f.change < 0 ? "text-red-300" : "text-muted"}`}>
                {f.change > 0 ? <ArrowUpRight size={11} aria-hidden /> : f.change < 0 ? <ArrowDownRight size={11} aria-hidden /> : null}
                {f.change > 0 ? "+" : ""}
                {f.change} % <span className="hidden font-sans text-muted sm:inline">vs mois dernier</span>
              </p>
            )}
          </div>
        ))}
      </section>

      <RevenueChart data={monthlyRevenue(paid, now)} />

      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-medium">Activité récente</h2>
          <Link href="/admin/commandes" className="text-[11.5px] text-muted hover:text-fg">
            Toutes les commandes →
          </Link>
        </header>
        {events.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12.5px] text-muted">Pas encore d&apos;activité.</p>
        ) : (
          <ol className="divide-y divide-line">
            {events.map((e) => (
              <li key={e.id}>
                <Link href={`/admin/commandes/${e.order_id}`} className="block px-4 py-2.5 transition hover:bg-fg/[0.03]">
                  <p className="truncate text-[13px]">{e.body}</p>
                  <p className="text-[11.5px] text-muted">
                    {eventLabel[e.kind]} · {orderRef(e.order_id)} · {ago(e.created_at, now)}
                  </p>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
