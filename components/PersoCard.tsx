import Link from "next/link";
import PersoThumb from "@/components/PersoThumb";
import { cardBtn } from "@/components/sections";
import { fromPrice, PERSO_QUOTE, persoHref, type PersoProduct } from "@/lib/perso";

// Carte d'un objet personnalisable : la photo fait tout le travail, le nom et le prix dessous.
// shop : même présentation que les articles de la boutique, avec un bouton.
// grow : la photo s'étire pour s'aligner sur les cartes voisines.
export default function PersoCard({ product, big = false, shop = false, grow = false }: { product: PersoProduct; big?: boolean; shop?: boolean; grow?: boolean }) {
  const price = fromPrice(product);
  return (
    <Link href={persoHref(product)} className="group flex h-full flex-col rounded-tile outline-none focus-visible:ring-3 focus-visible:ring-accent">
      <div className={`grid place-items-center overflow-hidden rounded-tile bg-panel transition duration-300 group-hover:bg-[#eceeed] ${grow ? "flex-1" : ""}`}>
        <PersoThumb product={product} className={`w-full ${big ? "aspect-[4/3] max-h-[460px]" : "aspect-square"}`} />
      </div>
      {shop ? (
        <span className="flex flex-1 flex-col justify-between gap-3 px-1 pt-3.5 sm:flex-row sm:items-start">
          <span className="min-w-0">
            <span className="rond block text-[18px] font-semibold leading-snug tracking-[-0.01em]">{product.name}</span>
            <span className="mt-0.5 block tabular-nums text-muted">{price}</span>
          </span>
          <span className={cardBtn} aria-hidden>
            Créer
          </span>
        </span>
      ) : (
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 px-1 pt-4">
          <span className="rond text-[18px] font-semibold tracking-[-0.01em]">{product.name}</span>
          {!PERSO_QUOTE && <span className="shrink-0 tabular-nums text-muted">{price}</span>}
        </span>
      )}
      {big && <span className="mt-1 block max-w-[52ch] px-1 text-[16px] text-muted">{product.text}</span>}
    </Link>
  );
}
