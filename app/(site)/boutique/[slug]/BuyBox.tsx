"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Stepper } from "@/components/CartDrawer";
import { mainBtn } from "@/components/ui";
import { addToCart, setCartOpen } from "@/lib/cart";
import { swatch } from "@/lib/colors";
import { shortPrice } from "@/lib/site";
import { useProductColor } from "./ProductColor";

// Sur téléphone, une barre fixe en bas de l'écran reprend le bouton tant qu'il n'est pas visible.
function useAway() {
  const ref = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Écoute du défilement plutôt qu'IntersectionObserver : un saut d'un coup sous le bouton
    // (retour sur la page, ancre) ne déclencherait aucun changement d'intersection.
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        setAway(r.bottom < 64 || r.top > window.innerHeight - 40);
      });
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
  return [ref, away] as const;
}

function StickyBar({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <div
      aria-hidden={!show}
      inert={!show}
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl transition-transform duration-300 lg:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
    >
      <div className="mx-auto flex max-w-xl items-center gap-4">{children}</div>
    </div>
  );
}

// Choix de la couleur et de la quantité, puis ajout au panier, qui s'ouvre sur le côté.
export default function BuyBox({
  slug,
  name,
  priceCents,
  photos,
  photosByColor,
}: {
  slug: string;
  name: string;
  priceCents: number | null;
  photos: string[];
  photosByColor: Record<string, string[]>;
}) {
  const { color, setColor, options, hasColors } = useProductColor();
  const [qty, setQty] = useState(1);
  const [anchor, away] = useAway();

  if (priceCents === null) {
    const href = `/demande?type=sur-mesure&article=${slug}`;
    return (
      <div ref={anchor} className="mt-7">
        <Link href={href} className={`${mainBtn} h-15 w-full text-[18px]`}>
          Demander un devis
        </Link>
        <p className="mt-3 text-muted">Chaque pièce est différente : on vous fait un prix sous 48 heures, gratuitement.</p>
        <StickyBar show={away}>
          <p className="rond min-w-0 flex-1 truncate font-semibold">{name}</p>
          <Link href={href} className={`${mainBtn} shrink-0`}>
            Demander un devis
          </Link>
        </StickyBar>
      </div>
    );
  }

  function add() {
    addToCart(slug, color, qty, undefined, { name, cents: priceCents!, img: (hasColors ? photosByColor[color]?.[0] : undefined) ?? photos[0] });
    setCartOpen(true);
  }

  return (
    <div className="mt-7 space-y-7">
      {hasColors ? (
        <fieldset>
          <legend className="rond text-[17px] font-semibold">
            Couleur <span className="font-normal text-muted">{color.toLowerCase()}</span>
          </legend>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {options.map((c) => (
              <label key={c} className="cursor-pointer" title={c}>
                <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" />
                <span
                  className="grid size-10 place-items-center rounded-full ring-1 ring-inset ring-black/15 outline-offset-3 transition hover:scale-108 peer-checked:outline-2 peer-checked:outline-fg peer-focus-visible:outline-3 peer-focus-visible:outline-accent"
                  style={{ background: swatch(c) }}
                >
                  {color === c && <Check size={18} strokeWidth={3} className="text-white mix-blend-difference" aria-hidden />}
                </span>
                <span className="sr-only">{c}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-muted">Couleur au choix : précisez-la en note, au moment de commander.</p>
      )}

      <div ref={anchor} className="flex items-center gap-3">
        <Stepper qty={qty} name={name} onChange={setQty} min={1} big />
        <button type="button" onClick={add} className={`${mainBtn} h-15 flex-1 text-[18px]`}>
          Ajouter au panier
        </button>
      </div>
      <StickyBar show={away}>
        <span className="titre shrink-0 text-[24px] tabular-nums">{shortPrice(priceCents * qty)}</span>
        <button type="button" onClick={add} className={`${mainBtn} flex-1`}>
          Ajouter au panier
        </button>
      </StickyBar>
    </div>
  );
}
