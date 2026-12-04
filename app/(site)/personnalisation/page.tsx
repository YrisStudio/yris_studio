import type { Metadata } from "next";
import { Container, Eyebrow } from "@/components/ui";
import Customizer from "./Customizer";
import { persoModels } from "@/lib/perso";
import { formatPrice } from "@/lib/site";

const [keyring, plate] = persoModels.map((m) => formatPrice(m.priceCents));

export const metadata: Metadata = {
  title: "Personnalisation",
  description: `Écrivez votre prénom et voyez votre porte-clés ou votre plaque imprimée en 3D, en direct. Porte-clés ${keyring}, plaque ${plate}.`,
};

export default function PersonnalisationPage() {
  return (
    <section className="grid-bg relative overflow-hidden pb-24 pt-10 sm:pt-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-3xl rounded-full bg-fg/[0.05] blur-[140px]" />
      <Container className="relative">
        <div className="mb-8 text-center sm:mb-12 animate-rise">
          <Eyebrow>Personnalisation</Eyebrow>
          <h1 className="mt-6 text-4xl font-medium tracking-tight sm:text-6xl">À votre nom.</h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] text-muted">
            Écrivez un prénom, choisissez le modèle et les couleurs : l&apos;aperçu 3D change en direct. Porte-clés {keyring}, plaque de bureau {plate}.
          </p>
        </div>
        <Customizer />
      </Container>
    </section>
  );
}
