import type { Metadata } from "next";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Lost from "@/components/Lost";
import { Container, PrimaryLink, SecondaryLink } from "@/components/ui";

export const metadata: Metadata = { title: "Page introuvable" };

// Affichée en dehors de la mise en page du site : elle porte elle-même le thème, l'en-tête et le pied de page.
export default function NotFound() {
  return (
    <div className="theme-site flex flex-1 flex-col text-[17px] leading-normal">
      <Header />
      <main className="flex-1">
        <Container className="pb-24 pt-6 text-center">
          <Lost />
          <h1 className="titre text-[38px] sm:text-[56px]">Cette page n&apos;existe pas.</h1>
          <p className="mx-auto mt-4 max-w-md text-muted">L&apos;adresse a changé, ou l&apos;article n&apos;est plus en vente.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <PrimaryLink href="/personnalisation">Voir les objets</PrimaryLink>
            <SecondaryLink href="/">Retour à l&apos;accueil</SecondaryLink>
          </div>
        </Container>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
