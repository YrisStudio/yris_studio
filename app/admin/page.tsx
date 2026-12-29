import Link from "next/link";
import {
  CalendarClock,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CheckSquare,
  Cylinder,
  FileText,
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
import OrderRow from "./commandes/OrderRow";
import { getAllOrders, isLate } from "@/lib/orders";
import { isLow } from "@/lib/stock";
import { getConsumables, getStock } from "@/lib/stock-server";
import { formatPrice } from "@/lib/site";
import { stepMeta, stepOf, todoSteps } from "@/lib/steps";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata = { title: "Tableau de bord" };

const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
type Todo = { href: string; icon: LucideIcon; label: string; value: number; note?: string; tone: "alert" | "warn" | "calm" };

export default async function AdminHome() {
  await requireAdmin();
  const supabase = await createClient();
  const now = new Date();
  const [user, orders, resetAt, printers, jobs, spools, consumables, reportsRes, todosRes] = await Promise.all([
    getUser(),
    getAllOrders(),
    getStatsResetAt(),
    getPrinters(),
    getPrintJobs(),
    getStock(),
    getConsumables(),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "nouveau"),
    supabase.from("admin_todos").select("id", { count: "exact", head: true }).eq("done", false).eq("priority", 1),
  ]);

  // Le mois en cours, comparé au mois dernier à la même date.
  const paid = paidOrders(orders, resetAt);
  const r = periodRange("mois", now);
  const cur = periodStats(orders, paid, r.start, r.end);
  const prev = periodStats(orders, paid, r.prevStart, r.prevEnd);
  const pipeline = orders.filter((o) => o.status !== "terminée" && o.status !== "annulée").reduce((n, o) => n + (o.final_cents ?? o.estimated_cents ?? 0), 0);
  const figures = [
    { label: "Ventes du mois", value: formatPrice(cur.revenue), change: change(cur.revenue, prev.revenue) },
    { label: "Commandes", value: String(cur.newOrders), change: change(cur.newOrders, prev.newOrders) },
    { label: "Pas encore finies", value: formatPrice(pipeline), change: null },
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
  // Les commandes où c'est à l'atelier d'agir, les urgentes et les plus anciennes d'abord.
  const mine = orders
    .filter((o) => stepMeta[stepOf(o)].todo)
    .sort((a, b) => Number(isLate(b)) - Number(isLate(a)) || Number(b.priority === "urgente") - Number(a.priority === "urgente") || todoSteps.indexOf(stepOf(a)) - todoSteps.indexOf(stepOf(b)) || a.created_at.localeCompare(b.created_at));
  const waiting = orders.filter((o) => stepOf(o) === "attente").length;

  // Rappels : déclaration URSSAF qui approche, commandes récurrentes à créer.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(now);
  const [{ data: financeRow }, { count: recurringDue }] = await Promise.all([
    supabase.from("admin_settings").select("value").eq("key", "finance").maybeSingle(),
    supabase.from("recurring_orders").select("id", { count: "exact", head: true }).eq("active", true).lte("next_on", today),
  ]);
  const urssaf = urssafPeriods(now, sanitizeFinance(financeRow?.value).urssafPeriod).previous;
  const urssafDays = Math.ceil((urssaf.due.getTime() - now.getTime()) / 86_400_000);

  const todo: Todo[] = [
    {
      href: "/admin/atelier",
      icon: Printer,
      label: "Impressions",
      value: running.length,
      note: running.length ? `en cours · fin ~ ${timeFmt.format(nextEnd ?? now)}` : queuedHours ? `${formatHours(queuedHours)} en file` : "file vide",
      tone: "calm",
    },
    { href: "/admin/sav", icon: LifeBuoy, label: "Problèmes clients", value: reportsRes.count ?? 0, note: "un client attend une réponse", tone: "alert" },
    { href: "/admin/stock", icon: Cylinder, label: "Stock", value: lowStock, note: "à racheter", tone: "warn" },
    { href: "/admin/atelier", icon: Wrench, label: "Entretien", value: maintenance, note: "imprimante(s) à entretenir", tone: "warn" },
    { href: "/admin/todo", icon: CheckSquare, label: "Tâches urgentes", value: todosRes.count ?? 0, note: "dans ta liste de tâches", tone: "calm" },
    { href: "/admin/recurrentes", icon: CalendarClock, label: "Commandes régulières", value: recurringDue ?? 0, note: "à créer pour un client pro", tone: "warn" },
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

      {/* Les commandes qui attendent une action : on clique, la commande guide */}
      <section aria-label="Commandes à faire">
        <h2 className="mb-2 text-[16px] font-medium">À faire maintenant</h2>
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          {mine.length ? (
            <ul className="divide-y divide-line">
              {mine.slice(0, 6).map((o) => (
                <OrderRow key={o.id} order={o} late={isLate(o)} />
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2.5 px-5 py-5 text-[15px]">
              <CheckCircle2 size={19} className="shrink-0 text-accent" aria-hidden />
              Aucune commande n&apos;attend après toi.
            </p>
          )}
        </div>
        <Link href="/admin/commandes" className="mt-1 inline-flex min-h-11 items-center text-[14px] text-muted hover:text-fg">
          Toutes les commandes{waiting > 0 && ` (${waiting} en attente du client)`} →
        </Link>
      </section>

      {/* Les autres rappels : seulement ceux qui demandent quelque chose */}
      {attention.length > 0 && (
        <section aria-label="À ne pas oublier">
          <h2 className="mb-2 text-[16px] font-medium">À ne pas oublier</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
            {attention.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-fg/[0.03] sm:px-5">
                  <t.icon size={18} className={`shrink-0 ${t.tone === "alert" ? "text-red-300" : t.tone === "warn" ? "text-amber-300" : "text-muted"}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px]">{t.label}</span>
                    <span className="block text-[13px] text-muted">{t.note}</span>
                  </span>
                  <span className="font-mono text-[17px] tabular-nums">{t.value}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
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
    </div>
  );
}
