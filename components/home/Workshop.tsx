"use client";

import { useRef, useState } from "react";
import Customizer from "@/app/(site)/personnalisation/Customizer";
import PersoThumb from "@/components/PersoThumb";
import { fromPrice, PERSO_QUOTE, persoProducts } from "@/lib/perso";

// Les porte-clés d'abord, puis le reste dans l'ordre du catalogue.
const FIRST = ["porte-cles", "chaine", "patte-chien", "patte-chat", "medaille"];
const items = [...FIRST.map((id) => persoProducts.find((p) => p.id === id)!), ...persoProducts.filter((p) => !FIRST.includes(p.id))];

// L'atelier de l'accueil : on choisit l'objet dans la rangée, il s'ouvre dessous avec le prénom déjà écrit.
export default function Workshop() {
  const [id, setId] = useState(items[0].id);
  const body = useRef<HTMLDivElement>(null);
  return (
    <div>
      <div role="group" aria-label="Choisir un objet" className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 xl:mx-0 xl:grid xl:grid-cols-[repeat(13,minmax(0,1fr))] xl:gap-1.5 xl:overflow-visible xl:px-0">
        {items.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === id}
            onClick={() => {
              setId(p.id);
              // Sur téléphone, on remonte au début de l'objet choisi si l'on était plus bas.
              const top = body.current?.getBoundingClientRect().top ?? 0;
              if (top < 0) body.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="group w-[108px] shrink-0 snap-start scroll-ml-5 rounded-3xl p-1.5 text-center transition focus-visible:outline-3 focus-visible:outline-accent aria-pressed:bg-panel xl:w-auto"
          >
            <PersoThumb product={p} live={false} className="aspect-square w-full transition-transform duration-300 group-hover:scale-106" />
            <span className="mt-1 block text-[14px] font-medium leading-tight">{p.short}</span>
            {PERSO_QUOTE ? <span className="block pb-1.5" /> : <span className="mt-0.5 block pb-1.5 text-[13px] tabular-nums text-muted">{fromPrice(p)}</span>}
          </button>
        ))}
      </div>
      <div ref={body} className="mt-6 scroll-mt-20 sm:mt-10">
        <Customizer key={id} productId={id} />
      </div>
    </div>
  );
}
