import type { Metadata } from "next";
import { Suspense } from "react";
import { FinalCta } from "@/components/sections";
import { Container, Eyebrow } from "@/components/ui";
import { getCollections, getProducts } from "@/lib/products";
import { authEnabled } from "@/lib/supabase/server";
import { ShopBrowser, ShopBrowserFromUrl } from "./ShopBrowser";

export const metadata: Metadata = {
  title: "Boutique",
  description: "Accessoires, décorations d'événements, objets de bureau, maison et auto, imprimés en 3D à la commande.",
};

// Page préparée à l'avance, rafraîchie toutes les 5 minutes et dès qu'un article change
// dans le gestionnaire. Les filtres et les favoris sont appliqués dans le navigateur.
export const revalidate = 300;

export default async function BoutiquePage() {
  const [all, collections] = await Promise.all([getProducts(), getCollections()]);
  const props = { all, collections, showFavorite: authEnabled };

  return (
    <>
      {/* Bandeau court : on arrive directement sur les rayons et les articles. */}
      <section className="grid-bg relative overflow-hidden pb-8 pt-10 sm:pt-14">
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-60 max-w-3xl rounded-full bg-fg/[0.05] blur-[140px]" />
        <Container className="relative animate-rise">
          <Eyebrow>Boutique</Eyebrow>
          <h1 className="mt-4 text-4xl font-medium tracking-tight sm:text-5xl">Imprimé à la commande.</h1>
          <p className="mt-3 max-w-md text-[15px] text-muted">Accessoires, événements, bureau, maison, auto : chaque article est imprimé pour vous, dans la couleur de votre choix.</p>
        </Container>
      </section>

      <section className="theme-light pb-28">
        <Suspense fallback={<ShopBrowser {...props} />}>
          <ShopBrowserFromUrl {...props} />
        </Suspense>
      </section>
      <FinalCta />
    </>
  );
}
