import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import BuyBox from "./BuyBox";
import Gallery from "./Gallery";
import { ProductColorProvider } from "./ProductColor";
import Reassurance from "@/components/Reassurance";
import { ProductCard } from "@/components/sections";
import { Container, lineBtn } from "@/components/ui";
import { getProduct, getProducts } from "@/lib/products";
import { tactical } from "@/lib/fonts";
import { shortPrice, site } from "@/lib/site";

// Fiches préparées à l'avance pour chaque article, rafraîchies toutes les 5 minutes et dès
// qu'un article change dans le gestionnaire. Un nouvel article est préparé à sa première visite.
export const revalidate = 300;

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Article introuvable" };
  return {
    title: product.name,
    description: product.text,
    openGraph: product.photos[0] ? { images: [new URL(product.photos[0], site.url).href] } : undefined,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  // À voir aussi : le même rayon d'abord. L'airsoft et le reste de la boutique ne se mélangent pas.
  const airsoft = product.category === "Airsoft", all = (await getProducts()).filter((p) => p.slug !== slug && (p.category === "Airsoft") === airsoft);
  const related = [...all.filter((p) => p.category === product.category), ...all.filter((p) => p.category !== product.category)].slice(0, 4);
  // Données structurées : Google peut afficher le prix dans ses résultats.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || product.text,
    image: product.photos.map((p) => new URL(p, site.url).href),
    brand: { "@type": "Brand", name: "Yris Studio" },
    ...(product.priceCents !== null && {
      offers: {
        "@type": "Offer",
        price: (product.priceCents / 100).toFixed(2),
        priceCurrency: "EUR",
        availability: product.stockQty > 0 ? "https://schema.org/InStock" : "https://schema.org/MadeToOrder",
        url: `${site.url}/boutique/${product.slug}`,
      },
    }),
  };

  return (
    // Article airsoft : style sombre militaire de l'univers airsoft.
    <div className={airsoft ? `theme-airsoft ${tactical.variable}` : undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Container className="pb-24 lg:pt-6">
        <Link href={airsoft ? "/airsoft" : "/boutique"} className="mb-5 hidden w-fit items-center gap-1 text-[16px] text-muted transition hover:text-fg lg:inline-flex">
          <ChevronLeft size={18} aria-hidden /> {airsoft ? "Airsoft" : "Boutique"}
        </Link>

        <ProductColorProvider colors={product.colors}>
          <div className="lg:grid lg:grid-cols-[1.3fr_1fr] lg:gap-14">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <Gallery slug={product.slug} photos={product.photos} photosByColor={product.photosByColor} name={product.name} category={product.category} />
            </div>

            <div className="pt-7 lg:pt-2">
              <h1 className="titre text-[34px] sm:text-[44px]">{product.name}</h1>
              {product.text && <p className="mt-3 max-w-[46ch] text-muted">{product.text}</p>}
              {product.priceCents !== null && <p className="titre mt-5 text-[30px] tabular-nums">{shortPrice(product.priceCents)}</p>}

              <BuyBox slug={product.slug} name={product.name} priceCents={product.priceCents} photos={product.photos} photosByColor={product.photosByColor} />

              {/* Articles de la collection « personnalisable » : texte, logo, couleurs à la demande. */}
              {product.collections.includes("personnalisable") && (
                <Link
                  href={`/demande?type=sur-mesure&article=${product.slug}&perso=${encodeURIComponent(`${product.name} personnalisé : texte, logo, couleurs. `)}`}
                  className={`${lineBtn} mt-3 w-full`}
                >
                  Le faire à votre nom, sur devis
                </Link>
              )}

              {product.priceCents !== null && (
                <div className="mt-7">
                  <Reassurance lead={product.leadDays ?? 0} stock={product.stockQty > 0} />
                </div>
              )}

              {product.description && (
                <div className="mt-8 border-t border-line pt-6">
                  <h2 className="rond text-[17px] font-semibold">Description</h2>
                  <p className="mt-3 max-w-[60ch] whitespace-pre-line text-muted">{product.description}</p>
                </div>
              )}
            </div>
          </div>
        </ProductColorProvider>

        {related.length > 0 && (
          <section className="mt-24">
            <h2 className="titre mb-6 text-[28px] sm:text-[34px]">À voir aussi</h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
              {related.map((p) => (
                <li key={p.slug}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </div>
  );
}
