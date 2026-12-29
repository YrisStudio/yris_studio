import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import Customizer from "../Customizer";
import PersoCard from "@/components/PersoCard";
import { Container } from "@/components/ui";
import { PERSO_QUOTE, persoById, persoImage, persoProducts, rayons } from "@/lib/perso";
import { shortPrice, site } from "@/lib/site";

// Une page par objet personnalisable, générée depuis lib/perso.ts. Les autres adresses donnent une 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return persoProducts.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = persoById((await params).id);
  if (!p) return { title: "Personnaliser" };
  return { title: p.name, description: `${p.text} Personnalisez-le en direct, ${PERSO_QUOTE ? "devis gratuit sous 48 heures" : `à partir de ${shortPrice(p.priceCents)}`}.` };
}

export default async function PersoProductPage({ params }: { params: Promise<{ id: string }> }) {
  const p = persoById((await params).id);
  if (!p) notFound();
  const rayon = rayons.find((r) => r.id === p.rayon)!;
  // D'autres idées : le même rayon d'abord, puis les objets vedettes des autres.
  const more = [...persoProducts.filter((x) => x.rayon === p.rayon), ...persoProducts.filter((x) => x.star && x.rayon !== p.rayon)].filter((x) => x !== p).slice(0, 4);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.text,
    image: new URL(persoImage(p), site.url).href,
    brand: { "@type": "Brand", name: "Yris Studio" },
    offers: {
      "@type": "Offer",
      price: (p.priceCents / 100).toFixed(2),
      priceCurrency: "EUR",
      availability: "https://schema.org/MadeToOrder",
      url: `${site.url}/personnalisation/${p.id}`,
    },
  };

  return (
    <Container className="pb-24 lg:pt-6">
      {/* Sans prix, Google refuse une fiche produit : on ne l'envoie qu'avec un prix. */}
      {!PERSO_QUOTE && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <Link href={`/personnalisation#${rayon.id.toLowerCase()}`} className="mb-5 hidden w-fit items-center gap-1 text-[16px] text-muted transition hover:text-fg lg:inline-flex">
        <ChevronLeft size={18} aria-hidden /> {rayon.label}
      </Link>
      <Customizer key={p.id} productId={p.id} page />
      <section className="mt-24">
        <h2 className="titre mb-6 text-[28px] sm:text-[34px]">Avec le même prénom</h2>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
          {more.map((x) => (
            <li key={x.id}>
              <PersoCard product={x} />
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
