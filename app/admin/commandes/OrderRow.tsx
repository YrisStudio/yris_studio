import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { AdminOrder } from "@/lib/orders";
import { formatPrice } from "@/lib/site";
import { stepMeta, stepOf } from "@/lib/steps";

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

// Une commande sur une ligne : quoi, pour qui, combien, et ce qu'il y a à faire.
export default function OrderRow({ order: o, late }: { order: AdminOrder; late: boolean }) {
  const meta = stepMeta[stepOf(o)];
  const cents = o.final_cents ?? o.estimated_cents;
  return (
    <li>
      <Link href={`/admin/commandes/${o.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-fg/[0.03] sm:px-5">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{o.product_name ?? o.details?.split("\n")[0]?.slice(0, 80) ?? "Demande sans titre"}</span>
          <span className="block truncate text-[13px] text-muted">
            {o.customer_name ?? "Client"} · {dateFmt.format(new Date(o.created_at))}
            {o.assigned_to && ` · pour ${o.assigned_to}`}
          </span>
          <span className="mt-1.5 flex flex-wrap gap-1.5 text-[12.5px]">
            <span className={`rounded-md px-2 py-0.5 ${meta.pill}`}>{meta.action}</span>
            {o.priority === "urgente" && <span className="rounded-md bg-red-400/15 px-2 py-0.5 text-red-300">Urgent</span>}
            {late && <span className="rounded-md bg-red-400/15 px-2 py-0.5 text-red-300">En retard</span>}
            {o.payment === "payée" && <span className="rounded-md bg-accent/15 px-2 py-0.5 text-accent">Payée</span>}
          </span>
        </span>
        <span className="shrink-0 font-mono text-[14.5px]">{cents !== null ? formatPrice(cents) : <span className="text-muted">—</span>}</span>
        <ChevronRight size={17} className="shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  );
}
