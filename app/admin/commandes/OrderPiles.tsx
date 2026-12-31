import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import OrderRow from "./OrderRow";
import type { AdminOrder } from "@/lib/orders";
import { stepOf, type Pile } from "@/lib/steps";

// Urgentes d'abord, puis la date promise la plus proche, puis la plus ancienne.
export const inPile = (orders: AdminOrder[], pile: Pile) =>
  orders
    .filter((o) => pile.steps.includes(stepOf(o)))
    .sort((a, b) => Number(b.priority === "urgente") - Number(a.priority === "urgente") || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.created_at.localeCompare(b.created_at));

// Les commandes rangées par statut : la même vue sur l'accueil et sur la page Commandes.
// Le premier statut reste affiché même vide, pour savoir d'un coup d'œil qu'il n'y a rien à faire.
export default function OrderPiles({
  orders,
  piles,
  lateIds,
  empty,
  max = Infinity,
  heading: H = "h2",
}: {
  orders: AdminOrder[];
  piles: Pile[];
  lateIds: string[];
  empty: string;
  max?: number; // lignes par statut, puis un lien vers la page Commandes
  heading?: "h2" | "h3";
}) {
  const groups = piles.map((pile) => ({ pile, list: inPile(orders, pile) })).filter((g, i) => i === 0 || g.list.length);
  return (
    <div className="space-y-5">
      {groups.map(({ pile, list }) => (
        <section key={pile.id} id={pile.id} aria-label={pile.label} className="scroll-mt-20">
          <H className="flex items-center gap-2 text-[15px] font-medium">
            <span className={`size-2.5 shrink-0 rounded-full ${pile.dot}`} aria-hidden />
            {pile.label}
            <span className="font-mono text-[14px] font-normal text-muted">{list.length}</span>
          </H>
          {list.length > 0 && <p className="mt-0.5 text-[13px] text-muted">{pile.hint}</p>}
          <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-panel">
            {list.length ? (
              <ul className="divide-y divide-line">
                {list.slice(0, max).map((o) => (
                  <OrderRow key={o.id} order={o} late={lateIds.includes(o.id)} />
                ))}
                {list.length > max && (
                  <li>
                    <Link href={`/admin/commandes#${pile.id}`} className="flex min-h-12 items-center justify-center text-[13.5px] text-muted hover:text-fg">
                      Voir les {list.length - max} autres
                    </Link>
                  </li>
                )}
              </ul>
            ) : (
              <p className="flex items-center gap-2.5 px-4 py-4 text-[14.5px] sm:px-5">
                <CheckCircle2 size={18} className="shrink-0 text-accent" aria-hidden />
                {empty}
              </p>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
