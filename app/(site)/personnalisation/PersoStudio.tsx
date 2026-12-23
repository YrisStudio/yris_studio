"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Customizer from "./Customizer";
import { persoById, persoImage, persoProducts } from "@/lib/perso";
import { formatPrice } from "@/lib/site";

// Atelier de personnalisation de la page d'accueil : on choisit l'objet, le configurateur s'ouvre dessous.
// Le prénom tapé est gardé d'un objet à l'autre.
export default function PersoStudio() {
  const [id, setId] = useState(persoProducts[0].id);
  const [name, setName] = useState("");
  const product = persoById(id)!;

  return (
    <div>
      {/* Une rangée qui défile sur téléphone, une grille ensuite. */}
      <div
        role="group"
        aria-label="Choisir un objet"
        className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 pt-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0"
      >
        {persoProducts.map((p) => {
          const on = p.id === id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              onClick={() => setId(p.id)}
              className={`group w-36 shrink-0 snap-start scroll-ml-5 rounded-2xl border p-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto ${
                on ? "border-accent bg-accent/10" : "border-line-strong bg-panel hover:border-fg/35"
              }`}
            >
              <span className="block overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_40%,#3a3a37,#1d1d1b_75%)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- petite vignette déjà optimisée */}
                <img
                  src={persoImage(p)}
                  alt=""
                  width={720}
                  height={540}
                  loading="lazy"
                  className="h-auto w-full transition duration-500 group-hover:scale-105"
                />
              </span>
              <span className="block px-1.5 pb-1 pt-2.5">
                <span className="block text-[14px] font-medium leading-tight sm:text-[15px]">{p.short}</span>
                <span className="mt-1 block font-mono text-[12px] text-muted">dès {formatPrice(p.priceCents)}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mb-5 mt-9 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div aria-live="polite">
          <h3 className="text-2xl font-medium tracking-tight">{product.name}</h3>
          <p className="mt-1.5 max-w-xl text-[15px] text-muted">{product.text}</p>
        </div>
        <Link href="/personnalisation" className="group inline-flex items-center gap-0.5 text-sm font-medium text-accent hover:text-fg">
          Voir par occasion
          <ChevronRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
      <Customizer key={id} productId={id} name={name} onName={setName} />
    </div>
  );
}
