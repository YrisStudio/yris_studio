"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/sections";
import { Container } from "@/components/ui";
import type { Collection } from "@/lib/products";
import { categories, categoryLabel, type Category, type Product } from "@/lib/site";

const sorts = [
  { id: "", label: "Sélection", title: "Notre sélection" },
  { id: "prix", label: "Prix ↑", title: "Prix croissant" },
  { id: "prix-desc", label: "Prix ↓", title: "Prix décroissant" },
] as const;

type Props = { all: Product[]; collections: Collection[]; showFavorite: boolean };

// Lit les filtres dans l'adresse (?categorie=…&tri=…&collection=…). La page elle-même est
// préparée à l'avance : changer de filtre ne repasse pas par le serveur.
export function ShopBrowserFromUrl(props: Props) {
  const q = useSearchParams();
  return <ShopBrowser {...props} categorie={q.get("categorie")} tri={q.get("tri")} collection={q.get("collection")} />;
}

export function ShopBrowser({
  all,
  collections,
  showFavorite,
  categorie = null,
  tri = null,
  collection = null,
}: Props & { categorie?: string | null; tri?: string | null; collection?: string | null }) {
  const currentCollection = collections.find((c) => c.slug === collection) ?? null;
  const current = categories.find((c) => c.toLowerCase() === categorie) ?? null;
  const sort = sorts.find((s) => s.id === tri)?.id ?? "";

  let products = current ? all.filter((p) => p.category === current) : all;
  if (currentCollection) products = products.filter((p) => p.collections.includes(currentCollection.slug));
  if (sort) {
    // Les articles sur devis passent à la fin, quel que soit l'ordre.
    const price = (c: number | null) => (c === null ? Infinity : sort === "prix" ? c : -c);
    products = [...products].sort((a, b) => price(a.priceCents) - price(b.priceCents));
  }

  const href = (cat: Category | null, s: string = sort) => {
    const q = new URLSearchParams({ ...(cat ? { categorie: cat.toLowerCase() } : {}), ...(s ? { tri: s } : {}) }).toString();
    return `/boutique${q ? `?${q}` : ""}`;
  };
  const count = (cat: Category | null) => (cat ? all.filter((p) => p.category === cat).length : all.length);
  const pill =
    "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm transition-colors aria-[current=page]:border-fg aria-[current=page]:bg-fg aria-[current=page]:text-bg";

  return (
    <>
      {/* Filtres collés en haut pendant le défilement. */}
      <div className="sticky top-16 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <Container className="flex flex-wrap items-center justify-between gap-3 py-3">
          <nav aria-label="Catégories" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-0.5">
            {[null, ...categories].map((cat) => (
              <Link
                key={cat ?? "tout"}
                href={href(cat)}
                scroll={false}
                aria-current={cat === current ? "page" : undefined}
                className={`${pill} shrink-0 border-line-strong bg-panel-2 hover:border-fg`}
              >
                {cat ? categoryLabel(cat) : "Tout"}
                <span className="font-mono text-[11px] opacity-60">{count(cat)}</span>
              </Link>
            ))}
          </nav>
          <nav aria-label="Trier" className="flex items-center gap-1 whitespace-nowrap text-sm">
            <span className="mr-1 text-muted">Trier :</span>
            {sorts.map((s) => (
              <Link
                key={s.id || "selection"}
                href={href(current, s.id)}
                scroll={false}
                title={s.title}
                aria-current={s.id === sort ? "page" : undefined}
                className="rounded-md px-2 py-1 text-muted hover:text-fg aria-[current=page]:font-medium aria-[current=page]:text-fg"
              >
                {s.label}
              </Link>
            ))}
          </nav>
        </Container>
      </div>

      <Container className="pt-10">
        {collections.length > 0 && (
          <nav aria-label="Collections" className="mb-6 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Collections :</span>
            {collections.map((c) => (
              <Link
                key={c.slug}
                href={currentCollection?.slug === c.slug ? "/boutique" : `/boutique?collection=${c.slug}`}
                scroll={false}
                aria-current={currentCollection?.slug === c.slug ? "page" : undefined}
                className="rounded-full border border-line-strong px-3 py-1 transition hover:border-fg aria-[current=page]:border-accent aria-[current=page]:bg-accent aria-[current=page]:text-white"
              >
                {c.name}
              </Link>
            ))}
          </nav>
        )}
        {currentCollection?.description && <p className="-mt-2 mb-6 text-[15px] text-muted">{currentCollection.description}</p>}
        {products.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p, i) => (
              <ProductCard key={p.slug} product={p} index={i} showFavorite={showFavorite} />
            ))}
          </div>
        ) : (
          <p className="py-20 text-center text-muted">Aucun article dans cette catégorie pour l&apos;instant.</p>
        )}
        <p className="mt-12 text-center text-sm text-muted">
          Vous ne trouvez pas votre pièce ?{" "}
          <Link href="/demande?type=sur-mesure" className="font-medium text-accent underline-offset-4 hover:underline">
            On la fabrique sur mesure
          </Link>
          .
        </p>
      </Container>
    </>
  );
}
