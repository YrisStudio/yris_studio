"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Minus, Package, Plus, X } from "lucide-react";
import Delivery from "@/components/Delivery";
import { mainBtn } from "@/components/ui";
import { cartCount, MAX_QTY, setCartOpen, setQty, useCart, useCartOpen, type CartItem } from "@/lib/cart";
import { persoBySlug, persoHref, persoImage, persoPrice, persoSummary, valuesKey } from "@/lib/perso";
import { formatPrice } from "@/lib/site";

// Ce qu'on montre d'un article : les prix sont relus par le serveur au moment de payer.
export function cartLine(i: CartItem) {
  const perso = persoBySlug(i.slug);
  return {
    name: perso?.name ?? i.view?.name ?? i.slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()),
    cents: perso && i.opts ? persoPrice(perso, i.opts) : (i.view?.cents ?? null),
    img: i.view?.img ?? (perso ? persoImage(perso) : null),
    detail: perso && i.opts ? persoSummary(perso, i.opts) : i.color === "Au choix" ? "" : i.color,
    // Objet personnalisé : le lien rouvre la fiche avec ses réglages.
    href: perso ? persoHref(perso, i.opts) : `/boutique/${i.slug}`,
  };
}

// min = 0 : « moins » retire l'article (panier). field : le nombre s'écrit aussi au clavier, sous ce nom de champ.
export function Stepper({
  qty,
  name,
  onChange,
  min = 0,
  max = MAX_QTY,
  big = false,
  field,
}: {
  qty: number;
  name: string;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  big?: boolean;
  field?: string;
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n || min)));
  const cls = `grid ${big ? "h-14 w-11" : "size-9"} place-items-center rounded-full text-muted transition hover:bg-panel hover:text-fg disabled:opacity-40`;
  return (
    <div className="inline-flex shrink-0 items-center rounded-btn border border-line-strong" role="group" aria-label={`Quantité : ${name}`}>
      <button type="button" onClick={() => set(qty - 1)} disabled={qty <= min} aria-label={qty > 1 || min ? "Un de moins" : "Retirer"} className={cls}>
        <Minus size={16} aria-hidden />
      </button>
      {field ? (
        <input
          name={field}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={qty}
          onChange={(e) => set(parseInt(e.target.value))}
          aria-label="Quantité"
          className="w-14 bg-transparent text-center text-[17px] font-medium tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
      ) : (
        <span className={`min-w-6 text-center font-medium tabular-nums ${big ? "text-[17px]" : "text-[15px]"}`} aria-live="polite">
          {qty}
        </span>
      )}
      <button type="button" onClick={() => set(qty + 1)} disabled={qty >= max} aria-label="Un de plus" className={cls}>
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}

export default function CartDrawer() {
  const open = useCartOpen(), items = useCart(), pathname = usePathname();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // Nouvelle page : le panneau se referme.
  useEffect(() => setCartOpen(false), [pathname]);

  const lines = items.map((i) => ({ i, ...cartLine(i) }));
  const total = lines.every((l) => l.cents !== null) ? lines.reduce((n, l) => n + l.i.qty * l.cents!, 0) : null;
  const count = cartCount(items);

  return (
    <dialog
      ref={ref}
      aria-label="Votre panier"
      onClose={() => setCartOpen(false)}
      onClick={(e) => e.target === e.currentTarget && setCartOpen(false)}
      className="tiroir bg-panel-2 text-fg"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-6 pb-2 pt-5">
          <h2 className="titre text-2xl">{count ? `Votre panier (${count})` : "Votre panier"}</h2>
          <button type="button" onClick={() => setCartOpen(false)} aria-label="Fermer le panier" className="-mr-2 grid size-11 place-items-center rounded-full transition hover:bg-panel">
            <X size={22} aria-hidden />
          </button>
        </div>

        {lines.length ? (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
              {lines.map((l) => (
                <li key={`${l.i.slug}-${l.i.color}-${valuesKey(l.i.opts)}`} className="flex gap-4 py-5">
                  <Link href={l.href} className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-panel" tabIndex={-1} aria-hidden>
                    {/* eslint-disable-next-line @next/next/no-img-element -- photo prise par le site ou déjà optimisée */}
                    {l.img ? <img src={l.img} alt="" className="size-full object-cover" /> : <Package className="text-muted" strokeWidth={1.5} aria-hidden />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex justify-between gap-3">
                      <Link href={l.href} className="rond font-semibold leading-snug underline-offset-4 hover:underline">
                        {l.name}
                      </Link>
                      {l.cents !== null && <span className="shrink-0 tabular-nums">{formatPrice(l.cents * l.i.qty)}</span>}
                    </div>
                    {l.detail && <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-muted">{l.detail}</p>}
                    <div className="mt-auto pt-3">
                      <Stepper qty={l.i.qty} name={l.name} onChange={(n) => setQty(l.i.slug, l.i.color, n, l.i.opts)} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
              {total !== null && (
                <p className="flex items-baseline justify-between">
                  <span className="text-muted">Total, hors livraison</span>
                  <span className="rond text-2xl font-semibold tabular-nums">{formatPrice(total)}</span>
                </p>
              )}
              <p className="mt-1 text-[15px] text-muted">
                <Delivery before="Livraison estimée " />
              </p>
              <Link href="/panier" className={`${mainBtn} mt-4 w-full`}>
                Commander
              </Link>
              <button type="button" onClick={() => setCartOpen(false)} className="mt-2 w-full rounded-full py-3 text-[16px] font-medium text-muted hover:text-fg">
                Continuer mes achats
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <p className="titre text-xl">Il est encore vide.</p>
            <p className="mt-2 text-muted">Écrivez un prénom, on en fait un objet.</p>
            <Link href="/personnalisation" className={`${mainBtn} mt-6`}>
              Commencer à personnaliser
            </Link>
          </div>
        )}
      </div>
    </dialog>
  );
}
