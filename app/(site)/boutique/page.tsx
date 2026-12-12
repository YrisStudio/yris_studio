import type { Metadata } from "next";
import Link from "next/link";
import { CategoryGlyph } from "@/components/Art";
import { FinalCta } from "@/components/sections";
import { Container, Eyebrow } from "@/components/ui";
import { getProducts } from "@/lib/products";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = {
  title: "Boutique",
  description: "Tous nos articles imprimés en 3D à la commande : accessoires, décoration, bureau, airsoft et pièces sur mesure.",
};

// Page préparée à l'avance, rafraîchie toutes les 5 minutes et dès qu'un article change
// dans le gestionnaire. Une seule grille : tous les articles en vente, dans l'ordre choisi.
export const revalidate = 300;

export default async function BoutiquePage() {
  const products = await getProducts();

  return (
    <>
      <section className="grid-bg relative overflow-hidden pb-8 pt-10 sm:pt-14">
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-60 max-w-3xl rounded-full bg-fg/[0.05] blur-[140px]" />
        <Container className="relative animate-rise">
          <Eyebrow>Boutique</Eyebrow>
          <h1 className="mt-4 text-4xl font-medium tracking-tight sm:text-5xl">Imprimé à la commande.</h1>
          <p className="mt-3 max-w-md text-[15px] text-muted">Chaque article est imprimé pour vous, dans la couleur de votre choix.</p>
        </Container>
      </section>

      <section className="theme-light pb-28 pt-10">
        <Container>
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
            {products.length} article{products.length > 1 ? "s" : ""}
          </p>
          {products.length ? (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <li key={p.slug} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-panel-2 transition hover:-translate-y-0.5 hover:border-line-strong">
                  <Link href={`/boutique/${p.slug}`} tabIndex={-1} aria-hidden className="block overflow-hidden">
                    {p.photos[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- rendus statiques ou photos Supabase Storage
                      <img
                        src={p.photos[0]}
                        alt=""
                        loading="lazy"
                        className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <CategoryGlyph category={p.category} className="aspect-square w-full rounded-none border-0" />
                    )}
                  </Link>
                  <div className="flex flex-1 items-end justify-between gap-4 p-5">
                    <div className="min-w-0">
                      <h2 className="text-lg font-medium tracking-tight">{p.name}</h2>
                      <p className={`mt-1 font-mono text-sm ${p.priceCents === null ? "text-muted" : "text-fg"}`}>{formatPrice(p.priceCents)}</p>
                    </div>
                    <Link
                      href={`/boutique/${p.slug}`}
                      aria-label={`Voir ${p.name}`}
                      className="shrink-0 rounded-lg border border-line-strong bg-panel-2 px-4 py-2 text-sm font-medium transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
                    >
                      Voir
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 rounded-2xl border border-dashed border-line-strong p-10 text-center text-muted">
              Aucun article en vente pour le moment.
            </p>
          )}
        </Container>
      </section>
      <FinalCta />
    </>
  );
}
