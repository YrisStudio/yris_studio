import { Suspense } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, CalendarClock, FileText, LifeBuoy, Printer, Wrench, type LucideIcon } from "lucide-react";
import AutoRefresh from "./_dashboard/AutoRefresh";
import Messages, { MessagesShortcut } from "./_dashboard/Messages";
import RevenueChart from "./_dashboard/RevenueChart";
import OrderPiles from "./commandes/OrderPiles";
import { getStatsResetAt, requireAdmin } from "@/lib/admin";
import { formatHours, hoursUntilMaintenance, planPrinter } from "@/lib/atelier";
import { getPrintJobs, getPrinters } from "@/lib/atelier-server";
import { clientKey } from "@/lib/clients";
import { change, monthlyRevenue, paidOrders, periodRange, periodStats } from "@/lib/dashboard";
import { sanitizeFinance, urssafPeriods } from "@/lib/finance";
import { getAllOrders, isLate } from "@/lib/orders";
import { formatPrice } from "@/lib/site";
import { openPiles } from "@/lib/steps";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata = { title: "Accueil" };

const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
type Reminder = { key: string; href: string; icon: LucideIcon; label: string; note: string; tone: "alert" | "warn" | "calm" };

export default async function AdminHome() {
  await requireAdmin();
  const supabase = await createClient();
  const now = new Date();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(now);
  const [user, orders, resetAt, printers, jobs, { count: reports }, { data: financeRow }, { data: regular }] = await Promise.all([
    getUser(),
    getAllOrders(),
    getStatsResetAt(),
    getPrinters(),
    getPrintJobs(),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "nouveau"),
    supabase.from("admin_settings").select("value").eq("key", "finance").maybeSingle(),
    supabase.from("recurring_orders").select("id, title, customer_name, customer_email, customer_company").eq("active", true).lte("next_on", today).order("next_on"),
  ]);

  // Le mois en cours, comparé au mois dernier à la même date.
  const paid = paidOrders(orders, resetAt);
  const r = periodRange("mois", now);
  const cur = periodStats(orders, paid, r.start, r.end);
  const prev = periodStats(orders, paid, r.prevStart, r.prevEnd);
  const pipeline = orders.filter((o) => o.status !== "terminée" && o.status !== "annulée").reduce((n, o) => n + (o.final_cents ?? o.estimated_cents ?? 0), 0);
  const figures = [
    { label: "Ventes du mois", value: formatPrice(cur.revenue), change: change(cur.revenue, prev.revenue) },
    { label: "Commandes du mois", value: String(cur.newOrders), change: change(cur.newOrders, prev.newOrders) },
    { label: "Pas encore finies", value: formatPrice(pipeline), change: null },
  ];

  // Rappels : seulement ceux qui demandent quelque chose.
  const running = jobs.active.filter((j) => j.status === "en cours");
  const queuedHours = jobs.active.filter((j) => j.status === "à faire").reduce((n, j) => n + Number(j.hours) * j.quantity, 0);
  const nextEnd = running
    .map((j) => planPrinter(jobs.active.filter((x) => x.printer_id === j.printer_id), now).get(j.id)?.end)
    .filter(Boolean)
    .sort((a, b) => a!.getTime() - b!.getTime())[0];
  const maintenance = printers.filter((p) => hoursUntilMaintenance(p) <= 0).length;
  const urssaf = urssafPeriods(now, sanitizeFinance(financeRow?.value).urssafPeriod).previous;
  const urssafDays = Math.ceil((urssaf.due.getTime() - now.getTime()) / 86_400_000);
  const reminders: Reminder[] = [];
  if (reports) reminders.push({ key: "sav", href: "/admin/sav", icon: LifeBuoy, tone: "alert", label: `${reports} problème${reports > 1 ? "s" : ""} client`, note: "Un client attend une réponse." });
  for (const o of regular ?? [])
    reminders.push({ key: o.id, href: `/admin/clients/${clientKey(o.customer_email)}#regulieres`, icon: CalendarClock, tone: "warn", label: `Commande régulière à créer : ${o.title}`, note: o.customer_company ?? o.customer_name ?? o.customer_email });
  if (urssafDays >= 0 && urssafDays <= 10)
    reminders.push({ key: "urssaf", href: "/admin/finances", icon: FileText, tone: "warn", label: "Déclaration URSSAF", note: `${urssaf.label}, avant le ${urssaf.due.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` });
  if (maintenance) reminders.push({ key: "entretien", href: "/admin/atelier", icon: Wrench, tone: "warn", label: "Entretien d'imprimante", note: `${maintenance} imprimante${maintenance > 1 ? "s" : ""} à entretenir` });
  if (running.length)
    reminders.push({ key: "impressions", href: "/admin/atelier", icon: Printer, tone: "calm", label: `${running.length} impression${running.length > 1 ? "s" : ""} en cours`, note: `Fin vers ${timeFmt.format(nextEnd ?? now)}${queuedHours ? `, puis ${formatHours(queuedHours)} en file` : ""}` });

  const firstName = (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ?? user?.email?.split(/[.@]/)[0] ?? "";
  const hour = Number(timeFmt.format(now).slice(0, 2));

  return (
    <div>
      <AutoRefresh />
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-[22px]">
            {hour < 18 ? "Bonjour" : "Bonsoir"}
            {firstName && ` ${firstName.charAt(0).toUpperCase()}${firstName.slice(1)}`}
          </h1>
          <p className="mt-0.5 text-[13px] text-muted first-letter:uppercase">{dayFmt.format(now)}</p>
        </div>
        <div className="min-[1180px]:hidden">
          <Suspense>
            <MessagesShortcut orders={orders} />
          </Suspense>
        </div>
      </header>

      {/* Ordinateur : commandes à gauche, messages tout à droite. Téléphone : l'un sous l'autre. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-7 gap-y-9 min-[1180px]:grid-cols-[minmax(0,1fr)_380px] min-[1180px]:grid-rows-[auto_1fr]">
        <section aria-label="Commandes">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-[17px] font-semibold tracking-tight">Commandes</h2>
            <Link href="/admin/commandes" className="inline-flex min-h-9 items-center text-[13.5px] text-muted hover:text-fg">
              Tout voir →
            </Link>
          </div>
          <OrderPiles orders={orders} piles={openPiles} lateIds={orders.filter(isLate).map((o) => o.id)} empty="Rien à traiter pour le moment." max={8} heading="h3" />
        </section>

        <section id="messages" aria-label="Messages" className="scroll-mt-20 min-[1180px]:col-start-2 min-[1180px]:row-span-2 min-[1180px]:row-start-1">
          <Suspense
            fallback={
              <>
                <h2 className="mb-2.5 text-[17px] font-semibold tracking-tight">Messages</h2>
                <p className="rounded-2xl border border-line bg-panel px-4 py-4 text-[14px] text-muted">Je vais chercher tes mails…</p>
              </>
            }
          >
            <Messages orders={orders} />
          </Suspense>
        </section>

        <div className="space-y-6">
          {reminders.length > 0 && (
            <section aria-label="À ne pas oublier">
              <h2 className="mb-2.5 text-[17px] font-semibold tracking-tight">À ne pas oublier</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
                {reminders.map((t) => (
                  <li key={t.key}>
                    <Link href={t.href} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-fg/[0.03] sm:px-5">
                      <t.icon size={18} className={`shrink-0 ${t.tone === "alert" ? "text-red-300" : t.tone === "warn" ? "text-amber-300" : "text-muted"}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px]">{t.label}</span>
                        <span className="block text-[13px] text-muted">{t.note}</span>
                      </span>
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
      </div>
    </div>
  );
}
