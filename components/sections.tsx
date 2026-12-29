import Link from "next/link";
import FavoriteButton from "@/components/FavoriteButton";
import { CategoryGlyph } from "@/components/Art";
import { Container, PrimaryLink, SecondaryLink } from "@/components/ui";
import { faq, shortPrice, type Product } from "@/lib/site";


export const cardBtn =
  "rond shrink-0 rounded-btn bg-panel px-4 py-2 text-center text-[15px] font-semibold transition group-hover:bg-cta group-hover:text-on-cta";

// Article de la boutique : une grande photo, le nom, le prix, un bouton. Toute la carte est cliquable.
export function ProductCard({ product: p, favorite = false, showFavorite = false }: { product: Product; favorite?: boolean; showFavorite?: boolean }) {
  return (
    <div className="group relative flex h-full flex-col">
      <div className="overflow-hidden rounded-tile bg-panel">
        {p.photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element -- rendus statiques ou photos Supabase Storage
          <img src={p.photos[0]} alt="" loading="lazy" className="aspect-square w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
        ) : (
          <CategoryGlyph category={p.category} className="aspect-square w-full" />
        )}
      </div>
      <div className="flex flex-1 flex-col justify-between gap-3 px-1 pt-3.5 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <h3 className="rond text-[18px] font-semibold leading-snug tracking-[-0.01em]">
            <Link href={`/boutique/${p.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-tile focus-visible:after:ring-3 focus-visible:after:ring-accent">
              {p.name}
            </Link>
          </h3>
          <p className="mt-0.5 tabular-nums text-muted">
            {shortPrice(p.priceCents)}
            {p.stockQty > 0 && p.priceCents !== null && <span className="text-accent"> · en stock</span>}
          </p>
        </div>
        <span className={cardBtn} aria-hidden>
          Voir
        </span>
      </div>
      {showFavorite && (
        <div className="absolute right-3 top-3 z-10">
          <FavoriteButton slug={p.slug} name={p.name} initial={favorite} />
        </div>
      )}
    </div>
  );
}

// « prénom ? » : le point d'interrogation ne part jamais seul à la ligne.
export const fr = (s: string) => s.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

export function Faq({ items = faq, title = "Questions fréquentes" }: { items?: readonly { q: string; a: string }[]; title?: string }) {
  return (
    <section className="py-20 sm:py-28">
      <Container className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <h2 className="titre text-[34px] sm:text-[52px]">{title}</h2>
        {/* Un seul élément ouvert à la fois (même name), contenu trouvable avec Ctrl+F. */}
        <div className="border-t border-line">
          {items.map((item) => (
            <details key={item.q} name="faq" className="question group border-b border-line">
              <summary className="rond flex list-none items-center justify-between gap-6 py-5 text-[19px] font-semibold tracking-[-0.01em]">
                {fr(item.q)}
                <span className="text-[28px] font-normal leading-none text-muted transition-transform duration-300 group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="max-w-[62ch] pb-6 pr-10 text-muted">{fr(item.a)}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}

type Cta = { href: string; label: string };

export function FinalCta({
  title = "Une pièce en tête ?",
  text = "Envoyez-nous un fichier, une photo ou quelques mots. Le devis est gratuit, sous 48 heures.",
  primary = { href: "/demande", label: "Demander un devis" },
  secondary = { href: "/personnalisation", label: "Personnaliser un objet" },
}: { title?: string; text?: string; primary?: Cta; secondary?: Cta }) {
  return (
    <Container className="pb-20 sm:pb-28">
      <section className="rounded-tile bg-panel px-6 py-16 text-center sm:py-24">
        <h2 className="titre mx-auto max-w-2xl text-[34px] sm:text-[52px]">{title}</h2>
        <p className="mx-auto mt-4 max-w-md text-[18px] text-muted">{text}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <PrimaryLink href={primary.href}>{primary.label}</PrimaryLink>
          <SecondaryLink href={secondary.href} className="!bg-lift hover:!bg-line">
            {secondary.label}
          </SecondaryLink>
        </div>
      </section>
    </Container>
  );
}
