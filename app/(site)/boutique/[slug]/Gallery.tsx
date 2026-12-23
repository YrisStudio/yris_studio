"use client";

import { useEffect, useRef, useState } from "react";
import { CategoryGlyph } from "@/components/Art";
import FavoriteButton from "@/components/FavoriteButton";
import type { Category } from "@/lib/site";
import { useProductColor } from "./ProductColor";

// Grandes photos à faire glisser + miniatures. Les photos rendues existent dans chaque couleur : en choisissant
// une couleur, on garde la même vue (studio, bureau…) dans la nouvelle teinte. Les vraies photos ajoutées dans
// le gestionnaire suivent. Sans aucune photo : l'icône du rayon.
export default function Gallery({
  slug,
  photos,
  photosByColor,
  name,
  category,
}: {
  slug: string;
  photos: string[];
  photosByColor: Record<string, string[]>;
  name: string;
  category: Category;
}) {
  const { color, hasColors } = useProductColor();
  const [current, setCurrent] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  const rendered = photosByColor[hasColors ? color : ""] ?? [];
  const all = new Set(Object.values(photosByColor).flat());
  const list = rendered.length ? [...rendered, ...photos.filter((p) => !all.has(p))] : photos;
  const index = Math.min(current, list.length - 1);

  // La photo affichée suit le doigt : on la relit sur la position de défilement.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const on = () => setCurrent(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, []);
  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" });

  const heart = (
    <div className="absolute right-5 top-5 z-10">
      <FavoriteButton slug={slug} name={name} initial={false} />
    </div>
  );
  if (!list.length)
    return (
      <div className="relative">
        <CategoryGlyph category={category} className="aspect-square w-full rounded-tile" />
        {heart}
      </div>
    );
  return (
    <div>
      <div className="relative max-lg:-mx-5 max-lg:sm:-mx-8">
        <div ref={strip} className="flex snap-x snap-mandatory overflow-x-auto bg-panel [scrollbar-width:none] lg:rounded-tile">
          {list.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- rendus statiques ou photo Supabase Storage
            <img
              key={i}
              src={src}
              alt={i ? `${name}, photo ${i + 1}` : `${name}${hasColors ? `, ${color}` : ""}`}
              loading={i > 1 ? "lazy" : undefined}
              fetchPriority={i ? undefined : "high"}
              className="aspect-square w-full shrink-0 snap-center object-cover"
            />
          ))}
        </div>
        {heart}
        {list.length > 1 && (
          <span className="absolute bottom-4 right-5 rounded-full bg-bg/85 px-3 py-1 text-[14px] tabular-nums text-fg backdrop-blur lg:hidden" aria-hidden>
            {index + 1} / {list.length}
          </span>
        )}
      </div>
      {list.length > 1 && (
        <ul className="mt-4 hidden grid-cols-6 gap-3 lg:grid">
          {list.map((src, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === index}
                className="block w-full overflow-hidden rounded-2xl opacity-60 ring-fg ring-offset-2 ring-offset-bg transition hover:opacity-100 focus-visible:outline-3 focus-visible:outline-accent aria-[current=true]:opacity-100 aria-[current=true]:ring-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" className="aspect-square w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* Les autres couleurs, chargées à l'avance : le changement de couleur est instantané. */}
      <div hidden>
        {Object.entries(photosByColor)
          .filter(([c]) => c !== color)
          .map(([c, srcs]) =>
            srcs[index] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={c} src={srcs[index]} alt="" loading="lazy" />
            ) : null,
          )}
      </div>
    </div>
  );
}
