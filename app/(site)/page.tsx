import type { Metadata } from "next";
import { Eye, FileText, Lock, ShieldCheck, Truck } from "lucide-react";
import Delivery from "@/components/Delivery";
import Keyrings from "@/components/home/Keyrings";
import Hero from "@/components/home/Hero";
import Moments from "@/components/home/Moments";
import Spare from "@/components/home/Spare";
import Story from "@/components/home/Story";
import Toys, { ToysIntro } from "@/components/home/Toys";
import Workshop from "@/components/home/Workshop";
import { Faq, ProductCard } from "@/components/sections";
import SetEspace from "@/components/SetEspace";
import { Container, SectionTitle } from "@/components/ui";
import { PERSO_QUOTE } from "@/lib/perso";
import { getProducts } from "@/lib/products";
import { site } from "@/lib/site";

// Page préparée à l'avance, rafraîchie toutes les 5 minutes et dès qu'un article change.
export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: `${site.name} · Écrivez un prénom, on en fait un objet` },
  description: "Porte-clés, pots à crayons, photophores, plaques de porte : écrivez un prénom, voyez l'objet en 3D tout de suite, recevez-le chez vous. Imprimé dans notre atelier.",
};

const facts = [
  { Icon: Eye, title: "Vous le voyez avant", text: "L'aperçu 3D est le modèle qu'on imprime" },
  ...(PERSO_QUOTE
    ? [
        { Icon: FileText, title: "Devis gratuit", text: "Votre prix par email, sous 48 heures" },
        { Icon: Lock, title: "Sans engagement", text: "Rien à payer avant votre accord" },
      ]
    : [
        { Icon: Truck, title: "Chez vous vite", text: <Delivery before="Commandé aujourd'hui : " /> },
        { Icon: Lock, title: "Paiement sécurisé", text: "Carte, Apple Pay, Google Pay" },
      ]),
  { Icon: ShieldCheck, title: "Un défaut ?", text: "On le réimprime, sans frais" },
];

export default async function Home() {
  // Quelques articles de la boutique : ceux « mis en avant » dans le gestionnaire d'abord. L'airsoft a sa propre page.
  const products = (await getProducts()).filter((p) => p.category !== "Airsoft" && p.priceCents !== null);
  const picked = [...products.filter((p) => p.featured), ...products.filter((p) => !p.featured)].slice(0, 4);

  return (
    <>
      <SetEspace espace="particulier" />
      <Hero />

      <Container className="pb-20 pt-4 sm:pb-28">
        <ul className="grid grid-cols-2 gap-x-6 gap-y-7 border-t border-line pt-8 lg:grid-cols-4">
          {facts.map(({ Icon, title, text }) => (
            <li key={title} className="flex flex-col gap-2 sm:flex-row sm:gap-3.5">
              <Icon size={22} strokeWidth={1.8} className="shrink-0 text-accent sm:mt-0.5" aria-hidden />
              <div>
                <p className="rond font-semibold leading-snug">{title}</p>
                <p className="mt-0.5 text-[16px] leading-snug text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>

      <Container className="pb-24 sm:pb-32">
        <Keyrings />
      </Container>

      <Container className="pb-10">
        <SectionTitle title="Essayez-les avant de les avoir" intro={<ToysIntro />} link={{ href: "/personnalisation", label: "Tous les objets" }} />
        <Toys />
      </Container>

      <Story />

      <Container className="pb-24 pt-10 sm:pb-32">
        <section id="personnaliser" className="scroll-mt-20">
          <SectionTitle title="À vous de jouer" intro="Choisissez un objet, réglez-le, et recevez votre devis gratuit sous 48 heures." />
          <Workshop />
        </section>
      </Container>

      <Container className="pb-24 sm:pb-32">
        <section id="moments" className="scroll-mt-24">
          <SectionTitle title="Les prochains grands jours" intro="De quoi arriver avec le bon cadeau, et à l'heure." />
          <Moments />
        </section>
      </Container>

      <Container className="pb-24 sm:pb-32">
        <Spare />
      </Container>

      {picked.length > 0 && (
        <Container>
          <section>
            <SectionTitle title="Déjà dessinés" intro="Des articles prêts à imprimer, dans la couleur de votre choix." link={{ href: "/boutique", label: "Toute la boutique" }} />
            <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
              {picked.map((p) => (
                <li key={p.slug}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          </section>
        </Container>
      )}

      <Faq />
    </>
  );
}
