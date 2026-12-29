import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PersoCard from "@/components/PersoCard";
import { FinalCta, ProductCard } from "@/components/sections";
import { Container } from "@/components/ui";
import { persoProducts } from "@/lib/perso";
import { getProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Boutique",
  description: "Tous nos articles imprimés en 3D à la commande : cadeaux à votre nom, accessoires, décoration et bureau.",
};

// Page préparée à l'avance, rafraîchie toutes les 5 minutes et dès qu'un article change
// dans le gestionnaire. Une seule grille, sans filtre : photo, nom, prix, bouton.
export const revalidate = 300;

export default async function BoutiquePage() {
  const all = await getProducts();
  // L'airsoft a son propre univers : ses articles sont sur /airsoft, un bandeau y mène.
  const products = all.filter((p) => p.category !== "Airsoft"), airsoft = all.filter((p) => p.category === "Airsoft");
  const stars = persoProducts.filter((p) => p.star), others = persoProducts.length - stars.length;
  // La dernière tuile prend toute la place qui reste sur la ligne, à 2 colonnes (téléphone) comme à 4.
  const n = products.length + stars.length, rest = `${n % 2 ? "col-span-1" : "col-span-2"} ${["lg:col-span-4", "lg:col-span-3", "lg:col-span-2", "lg:col-span-1"][n % 4]}`;

  return (
    <>
      <Container className="pb-20 pt-10 sm:pb-28 sm:pt-16">
        <h1 className="titre text-[42px] sm:text-[68px]">Boutique</h1>
        <p className="mt-4 max-w-xl text-[18px] text-muted">Rien n&apos;attend dans un entrepôt : chaque article est imprimé pour vous, dans la couleur de votre choix.</p>

        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-9 sm:mt-14 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-4">
          {products.map((p) => (
            <li key={p.slug}>
              <ProductCard product={p} />
            </li>
          ))}
          {stars.map((p) => (
            <li key={p.id}>
              <PersoCard product={p} shop />
            </li>
          ))}
          <li className={rest}>
            <Link
              href="/personnalisation"
              className="carte-verte group flex h-full min-h-60 flex-col justify-between gap-10 rounded-tile bg-cta p-7 text-on-cta transition hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-9"
            >
              <span className="titre max-w-[14ch] text-[26px] sm:text-[34px]">{others} autres objets à votre nom</span>
              <ArrowRight size={28} className="transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </li>
        </ul>

        {airsoft.length > 0 && (
          <Link href="/airsoft" className="group relative isolate mt-16 flex min-h-72 items-end overflow-hidden rounded-tile bg-[#0c0e0a] p-7 text-white sm:mt-20 sm:min-h-90 sm:p-10">
            {/* eslint-disable-next-line @next/next/no-img-element -- photo libre de droit, déjà optimisée */}
            <img src="/airsoft/hero.webp" alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover object-[50%_20%] opacity-90 transition-transform duration-1000 group-hover:scale-[1.03]" />
            <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 to-black/5" />
            <span className="flex w-full flex-wrap items-end justify-between gap-4">
              <span>
                <span className="titre block text-[34px]">Airsoft</span>
                <span className="mt-1 block text-white/80">
                  Holsters, porte-chargeurs et accessoires de terrain : {airsoft.length} article{airsoft.length > 1 ? "s" : ""}.
                </span>
              </span>
              <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />
            </span>
          </Link>
        )}
      </Container>
      <FinalCta />
    </>
  );
}
