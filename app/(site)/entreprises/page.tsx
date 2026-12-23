import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, ChevronRight, FlaskConical, Layers, Ruler, Store, Wrench } from "lucide-react";
import { Faq, FinalCta } from "@/components/sections";
import SetEspace from "@/components/SetEspace";
import { Container, PrimaryLink, SecondaryLink, SectionTitle } from "@/components/ui";
import { proAdvantages, proFaq, proQuoteHref, proServices, proSteps } from "@/lib/site";
import Series from "./Series";

export const metadata: Metadata = {
  title: "Entreprises",
  description:
    "Impression 3D pour les professionnels : prototypes, petites séries, pièces de rechange, gabarits et objets à votre logo. Devis sous 48 h, facture à votre société.",
};

const icons = { prototype: FlaskConical, serie: Layers, rechange: Wrench, outillage: Ruler, logo: BadgeCheck, signaletique: Store };

export default function EntreprisesPage() {
  return (
    <>
      <SetEspace espace="entreprise" />

      <Container className="pt-10 text-center sm:pt-16">
        <h1 className="titre mx-auto max-w-4xl text-[40px] sm:text-[68px]">L&apos;impression 3D au service de votre activité</h1>
        <p className="mx-auto mt-5 max-w-xl text-[18px] text-muted">
          Prototypes, petites séries, pièces de rechange, outillage et objets à votre logo. Devis sous 48 heures, facture au nom de votre société.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <PrimaryLink href={proQuoteHref()}>Demander un devis</PrimaryLink>
          <SecondaryLink href="#services">Voir ce qu&apos;on fabrique</SecondaryLink>
        </div>
        <Series />
        <ul className="mt-6 flex flex-wrap justify-center gap-x-8 gap-y-2 text-muted">
          <li>Sans minimum de commande</li>
          <li>Prix dégressifs</li>
          <li>Fichiers confidentiels</li>
        </ul>
      </Container>

      <section id="services" className="pt-24 sm:pt-32">
        <Container>
          <SectionTitle title="Ce qu'on fabrique pour vous" intro="Une pièce, une série ou un projet complet : dites-nous ce dont vous avez besoin." />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {proServices.map((s) => {
              const Icon = icons[s.id];
              return (
                <li key={s.id}>
                  <Link
                    href={`${proQuoteHref(s.id === "rechange" ? "sur-mesure" : "projet")}&service=${s.id}`}
                    className="group flex h-full flex-col rounded-tile bg-panel p-6 sm:p-7 transition hover:bg-[#eceeed] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Icon size={28} strokeWidth={1.6} className="text-accent" aria-hidden />
                    <h3 className="rond mt-5 text-[21px] sm:mt-8 font-semibold tracking-[-0.015em]">{s.title}</h3>
                    <p className="mt-1.5 flex-1 text-muted">{s.text}</p>
                    <span className="rond mt-6 hidden items-center gap-0.5 font-semibold text-accent sm:inline-flex">
                      Demander un devis <ChevronRight size={18} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      <section id="avantages" className="pt-24 sm:pt-32">
        <Container>
          <SectionTitle title="Pensé pour travailler avec vous" />
          <dl className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {proAdvantages.map((a) => (
              <div key={a.title} className="border-t border-line py-6">
                <dt className="rond text-[19px] font-semibold tracking-[-0.01em]">{a.title}</dt>
                <dd className="mt-1.5 text-muted">{a.text}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <section className="pt-20 sm:pt-28">
        <Container>
          <SectionTitle title="Du besoin à la livraison" />
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {proSteps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[auto_1fr] gap-x-5 rounded-tile bg-panel p-6 sm:block sm:p-7">
                <span className="rond grid size-10 place-items-center rounded-full bg-cta text-[18px] font-bold text-on-cta">{i + 1}</span>
                <h3 className="rond text-[19px] font-semibold tracking-[-0.01em] max-sm:self-center sm:mt-6">{s.title}</h3>
                <p className="mt-1.5 text-muted max-sm:col-start-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <Faq items={proFaq} />
      <FinalCta
        title="Un projet pour votre entreprise ?"
        text="Envoyez vos fichiers, vos plans ou quelques mots avec les quantités. Devis gratuit sous 48 heures."
        primary={{ href: proQuoteHref(), label: "Demander un devis" }}
        secondary={{ href: "/boutique", label: "Voir la boutique" }}
      />
    </>
  );
}
