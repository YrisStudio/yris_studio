"use client";

import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import OrderPiles, { inPile } from "./OrderPiles";
import OrderRow from "./OrderRow";
import type { AdminOrder } from "@/lib/orders";
import { orderRef } from "@/lib/site";
import { closedPiles, openPiles } from "@/lib/steps";

const fold = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Les commandes, rangées par statut. Rien ne se change ici : on ouvre la commande, et elle guide.
export default function OrdersBoard({ orders, people, me, lateIds }: { orders: AdminOrder[]; people: string[]; me: string | null; lateIds: string[] }) {
  const [query, setQuery] = useState("");
  const [who, setWho] = useState("");
  const q = fold(query.trim());

  const shown = orders.filter((o) => {
    if (who && (who === "personne" ? o.assigned_to : o.assigned_to !== who)) return false;
    return !q || fold([orderRef(o.id), o.customer_name, o.customer_email, o.customer_company, o.product_name, o.details, o.city, o.quote_number, o.invoice_number].filter(Boolean).join(" ")).includes(q);
  });
  const closed = closedPiles.map((pile) => ({ pile, list: inPile(shown, pile).reverse() })).filter((g) => g.list.length);

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Chercher un client, un objet…"
            aria-label="Chercher une commande"
            className="h-12 w-full rounded-xl border border-line bg-panel pl-10 pr-3 text-[16px] text-fg outline-none placeholder:text-muted/70 focus:border-accent"
          />
        </label>
        {people.length > 1 && (
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Qui s'en occupe" className="h-12 rounded-xl border border-line bg-panel px-3 text-[14px] text-fg outline-none focus:border-accent">
            <option value="">Toute l&apos;équipe</option>
            {people.map((p) => (
              <option key={p} value={p}>
                {p === me ? "Les miennes" : p}
              </option>
            ))}
            <option value="personne">Sans responsable</option>
          </select>
        )}
      </div>

      <div className="space-y-5">
        <OrderPiles orders={shown} piles={openPiles} lateIds={lateIds} empty={q || who ? "Rien à traiter dans cette recherche." : "Rien à traiter pour le moment."} />
        {closed.map(({ pile, list }) => (
          <details key={`${pile.id}-${Boolean(q)}`} open={Boolean(q)} className="group overflow-hidden rounded-2xl border border-line bg-panel">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3.5 text-[15px] hover:bg-fg/[0.03] sm:px-5 [&::-webkit-details-marker]:hidden">
              {pile.label} <span className="font-mono text-[14px] text-muted">{list.length}</span>
              <ChevronDown size={17} className="ml-auto text-muted transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="divide-y divide-line border-t border-line">
              {list.map((o) => (
                <OrderRow key={o.id} order={o} late={lateIds.includes(o.id)} />
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}
