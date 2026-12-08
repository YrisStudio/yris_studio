"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { addToCart, MAX_QTY } from "@/lib/cart";
import { swatch } from "@/lib/colors";
import { formatPrice } from "@/lib/site";
import { useProductColor } from "./ProductColor";

// Sur téléphone, une barre fixe en bas de l'écran reprend le bouton dès qu'on a défilé au-delà.
function useScrolledPast() {
  const ref = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Écoute du défilement plutôt qu'IntersectionObserver : un saut d'un coup sous le bouton
    // (retour sur la page, ancre) ne déclencherait aucun changement d'intersection.
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setPast(el.getBoundingClientRect().bottom < 0));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  return [ref, past] as const;
}

function StickyBar({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <div
      aria-hidden={!show}
      inert={!show}
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/90 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl transition-transform duration-300 lg:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
    >
      <div className="mx-auto flex max-w-[560px] items-center gap-3">{children}</div>
    </div>
  );
}

// Choix de la couleur et de la quantité, puis ajout au panier.
// La couleur est partagée avec l'aperçu 3D, qui se recolore en direct.
export default function BuyBox({ slug, name, priceCents }: { slug: string; name: string; priceCents: number | null }) {
  const { color, setColor, options, hasColors } = useProductColor();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [anchor, past] = useScrolledPast();

  function add() {
    addToCart(slug, color, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  if (priceCents === null) {
    return (
      <div ref={anchor} className="mt-8">
        <p className="text-sm text-muted">Chaque pièce est différente : on vous fait un prix sous 48 h, gratuitement.</p>
        <Link
          href={`/demande?type=sur-mesure&article=${slug}`}
          className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-fg px-5 py-3 text-sm font-medium text-bg transition hover:opacity-90"
        >
          Demander un devis
        </Link>
        <StickyBar show={past}>
          <p className="min-w-0 flex-1 truncate text-sm font-medium">{name}</p>
          <Link href={`/demande?type=sur-mesure&article=${slug}`} className="shrink-0 rounded-lg bg-fg px-4 py-2.5 text-sm font-medium text-bg">
            Demander un devis
          </Link>
        </StickyBar>
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <fieldset>
        <legend className="mb-2.5 font-mono text-[11px] uppercase tracking-wider text-muted">
          Couleur <span className="normal-case tracking-normal text-fg">· {color}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {options.map((c) => (
            <label key={c} className="cursor-pointer">
              <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" />
              <span className="inline-flex items-center gap-2 rounded-full border border-line-strong py-1.5 pl-1.5 pr-3.5 text-sm transition peer-checked:border-fg peer-checked:ring-1 peer-checked:ring-fg peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                {hasColors && (
                  <span className="size-5 rounded-full border border-black/10" style={{ background: swatch(c) }} aria-hidden />
                )}
                {c}
              </span>
            </label>
          ))}
        </div>
        {!hasColors && <p className="mt-2 text-xs text-muted">Précisez la couleur souhaitée dans le panier.</p>}
      </fieldset>

      <div ref={anchor} className="flex items-stretch gap-3">
        <div className="flex items-center rounded-lg border border-line-strong" role="group" aria-label="Quantité">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Moins" className="p-3 text-muted hover:text-fg">
            <Minus size={15} />
          </button>
          <span className="w-8 text-center font-mono text-sm" aria-live="polite">
            {qty}
          </span>
          <button type="button" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} aria-label="Plus" className="p-3 text-muted hover:text-fg">
            <Plus size={15} />
          </button>
        </div>
        <button
          type="button"
          onClick={add}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-medium text-white transition hover:brightness-110"
        >
          {added ? <Check size={16} aria-hidden /> : <ShoppingBag size={16} aria-hidden />}
          {added ? "Ajouté au panier" : `Ajouter · ${formatPrice(priceCents * qty)}`}
        </button>
      </div>
      {added && (
        <p role="status" className="text-sm">
          <Link href="/panier" className="font-medium text-accent underline underline-offset-4">
            Voir le panier
          </Link>{" "}
          ou continuez vos achats.
        </p>
      )}
      <StickyBar show={past}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-muted">
            {color} · {qty > 1 ? `${qty} × ` : ""}{formatPrice(priceCents)}
          </p>
        </div>
        {added ? (
          <Link href="/panier" className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-fg px-4 py-2.5 text-sm font-medium text-bg">
            <Check size={16} aria-hidden /> Voir le panier
          </Link>
        ) : (
          <button type="button" onClick={add} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white">
            <ShoppingBag size={16} aria-hidden /> Ajouter · {formatPrice(priceCents * qty)}
          </button>
        )}
      </StickyBar>
    </div>
  );
}
