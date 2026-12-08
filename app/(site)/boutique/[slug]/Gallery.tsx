"use client";

import { useState } from "react";
import { CategoryGlyph } from "@/components/Art";
import type { Category } from "@/lib/site";
import { useProductColor } from "./ProductColor";

// Grande photo + miniatures. Les photos rendues existent dans chaque couleur : en choisissant une
// couleur, on garde la même vue (studio, bureau…) dans la nouvelle teinte. Les vraies photos
// ajoutées dans le gestionnaire suivent. Sans aucune photo : l'illustration du rayon.
export default function Gallery({
  photos,
  photosByColor,
  name,
  category,
}: {
  photos: string[];
  photosByColor: Record<string, string[]>;
  name: string;
  category: Category;
}) {
  const { color, hasColors } = useProductColor();
  const [current, setCurrent] = useState(0);

  const rendered = photosByColor[hasColors ? color : ""] ?? [];
  const all = new Set(Object.values(photosByColor).flat());
  const list = rendered.length ? [...rendered, ...photos.filter((p) => !all.has(p))] : photos;
  const index = Math.min(current, list.length - 1);

  if (!list.length) {
    return <CategoryGlyph category={category} className="aspect-square w-full rounded-2xl border border-line" />;
  }
  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-line bg-panel">
        {/* eslint-disable-next-line @next/next/no-img-element -- rendus statiques ou photo Supabase Storage */}
        <img key={list[index]} src={list[index]} alt={`${name}${hasColors ? `, ${color}` : ""}`} className="aspect-square w-full object-cover" />
      </div>
      {list.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2">
          {list.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === index}
                className="block w-full overflow-hidden rounded-lg border border-line opacity-70 transition hover:opacity-100 aria-[current=true]:border-accent aria-[current=true]:opacity-100"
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
