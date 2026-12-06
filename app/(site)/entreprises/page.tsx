import type { Metadata } from "next";
import { BadgeCheck, Clock, FileText, FlaskConical, Layers, Repeat, Ruler, ShieldCheck, Store, TrendingDown, UserRound, Wrench } from "lucide-react";
import { Spotlight } from "@/components/motion";
import { Faq, FinalCta, stagger } from "@/components/sections";
import SetEspace from "@/components/SetEspace";
import { Container, Eyebrow, Mono, PrimaryLink, SecondaryLink, SectionTitle, TextLink } from "@/components/ui";
import { proAdvantages, proFaq, proQuoteHref, proServices, proSteps } from "@/lib/site";

export const metadata: Metadata = {
  title: "Entreprises",
  description:
    "Impression 3D pour les professionnels : prototypes, petites séries, pièces de rechange, gabarits et objets à votre logo. Devis sous 48 h, facture à votre société.",
};

const serviceIcons = { prototype: FlaskConical, serie: Layers, rechange: Wrench, outillage: Ruler, logo: BadgeCheck, signaletique: Store };
const advantageIcons = [Clock, FileText, TrendingDown, ShieldCheck, Repeat, UserRound];

// Illustration du héros : un devis pro, avec le prix unitaire qui baisse quand la quantité monte.
function ProQuoteCard() {
  const tiers = [
    { qty: "1", h: 100 },
    { qty: "10", h: 72 },
    { qty: "50", h: 52 },
    { qty: "100", h: 40 },
    { qty: "250", h: 31 },
  ];
  return (
    <div className="mx-auto w-full max-w-[460px] rounded-2xl border border-line-strong bg-panel p-5 text-left shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)] sm:p-6">
      <div className="flex items-center justify-between">
        <Mono>Devis professionnel</Mono>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-400">Envoyé sous 48 h</span>
      </div>
      <p className="mt-4 text-lg font-medium tracking-tight">Support de capteur · série</p>
      <p className="text-sm text-muted">Facturé à votre société · SIRET et TVA</p>
      <div className="mt-6">
        <Mono>Prix unitaire selon la quantité</Mono>
        <div className="mt-3 flex h-32 items-end gap-2.5" aria-hidden>
          {tiers.map((t, i) => (
            <div key={t.qty} className="flex flex-1 flex-col items-center gap-2">
              <div
                className={`w-full rounded-t-md ${i === 3 ? "bg-gradient-to-b from-accent-2 to-accent" : "bg-fg/15"}`}
                style={{ height: `${t.h * 0.95}px` }}
              />
              <span className="font-mono text-[11px] text-muted">{t.qty}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-center text-[11px] text-muted">pièces</p>
      </div>
    </div>
  );
}

export default function EntreprisesPage() {
  return (
    <>
      <SetEspace espace="entreprise" />

      {/* Héros */}
      <section className="grid-bg relative overflow-hidden pb-24 pt-14 sm:pt-24">
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[420px] max-w-4xl rounded-full bg-fg/[0.05] blur-[140px]" />
        <Container className="relative grid items-center gap-14 lg:grid-cols-[1.1fr_1fr]">
          <div className="animate-rise text-center lg:text-left">
            <Eyebrow>Yris pour les entreprises</Eyebrow>
            <h1 className="mt-6 text-[42px] font-medium leading-[1.05] tracking-tight sm:text-6xl">
              L&apos;impression 3D au service de{" "}
              <span className="bg-gradient-to-r from-accent-2 to-accent bg-clip-text text-transparent">votre activité.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-muted sm:text-base lg:mx-0">
              Prototypes, petites séries, pièces de rechange introuvables, outillage et objets à votre logo. Un devis sous 48 heures,
              une facture au nom de votre société.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3 lg:justify-start">
              <PrimaryLink href={proQuoteHref()}>Demander un devis pro</PrimaryLink>
              <SecondaryLink href="#services">Voir nos services</SecondaryLink>
            </div>
            <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted lg:justify-start">
              <li>✓ Sans minimum de commande</li>
              <li>✓ Prix dégressifs</li>
              <li>✓ Fichiers confidentiels</li>
            </ul>
          </div>
          <div className="animate-rise [animation-delay:300ms]">
            <ProQuoteCard />
          </div>
        </Container>
      </section>

      {/* Services */}
      <section id="services" className="theme-light py-28">
        <Container>
          <div data-reveal>
            <SectionTitle
              eyebrow="Services"
              title="Ce qu'on fabrique pour vous."
              intro="Une pièce, une série ou un projet complet : dites-nous ce dont vous avez besoin."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {proServices.map((s, i) => {
              const Icon = serviceIcons[s.id];
              return (
                <div key={s.id} data-reveal style={stagger(i % 3)}>
                  <Spotlight className="flex h-full flex-col p-6">
                    <span className="grid size-10 place-items-center rounded-lg border border-line bg-panel-2 transition-all duration-300 group-hover:rotate-6 group-hover:scale-110 group-hover:border-accent">
                      <Icon size={18} className="text-accent" aria-hidden />
                    </span>
                    <h3 className="mt-6 text-lg font-medium tracking-tight">{s.title}</h3>
                    <p className="mt-2 flex-1 text-sm text-muted">{s.text}</p>
                    <div className="relative mt-5">
                      <TextLink href={`${proQuoteHref(s.id === "rechange" ? "sur-mesure" : "projet")}&service=${s.id}`}>Demander un devis</TextLink>
                    </div>
                  </Spotlight>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Avantages */}
      <section id="avantages" className="relative overflow-hidden py-28">
        <div className="pointer-events-none absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-fg/[0.05] blur-[120px]" />
        <Container className="relative">
          <div data-reveal>
            <SectionTitle eyebrow="Avantages pros" title="Pensé pour travailler avec vous." />
          </div>
          <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {proAdvantages.map((a, i) => {
              const Icon = advantageIcons[i];
              return (
                <div key={a.title} data-reveal style={stagger(i % 3)} className="flex gap-4">
                  <Icon size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <div>
                    <h3 className="font-medium tracking-tight">{a.title}</h3>
                    <p className="mt-1.5 text-sm text-muted">{a.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Étapes */}
      <section className="theme-light grid-bg border-t border-line py-28">
        <Container>
          <div data-reveal>
            <SectionTitle eyebrow="Comment ça marche" title="Du besoin à la livraison." />
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {proSteps.map((s, i) => (
              <li key={s.title} data-reveal style={stagger(i, 120)}>
                <Spotlight className="h-full p-6">
                  <span className="block font-mono text-[11px] uppercase tracking-wider text-accent">Étape 0{i + 1}</span>
                  <h3 className="mt-2 text-lg font-medium tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted">{s.text}</p>
                </Spotlight>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <Faq items={proFaq} title="Vos questions de pro." />
      <FinalCta
        title="Un projet pour votre entreprise ?"
        text="Envoyez vos fichiers, vos plans ou quelques mots avec les quantités. Devis gratuit sous 48 heures."
        primary={{ href: proQuoteHref(), label: "Demander un devis pro" }}
        secondary={{ href: "/boutique", label: "Voir la boutique" }}
      />
    </>
  );
}
