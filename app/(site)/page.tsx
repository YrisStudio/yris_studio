import type { Metadata } from "next";
import { ArrowRight, Building2, FileUp, Lightbulb, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { CarPartCard, categoryIcons } from "@/components/Art";
import { CountUp, Spotlight } from "@/components/motion";
import { Faq, FilesMarquee, FinalCta, HowItWorks, Manifesto, ProductCard, stagger } from "@/components/sections";
import SetEspace from "@/components/SetEspace";
import { Container, Eyebrow, Mono, PrimaryLink, SecondaryLink, SectionTitle, TextLink } from "@/components/ui";
import PersoStudio from "./personnalisation/PersoStudio";
import { persoById, persoImage } from "@/lib/perso";
import { getProducts } from "@/lib/products";
import { shopCategories, shopHref, site } from "@/lib/site";

// Page préparée à l'avance, rafraîchie toutes les 5 minutes et dès qu'un article change.
export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: `${site.name} · ${site.tagline}` },
  description: site.description,
};

const title = "Vos idées. Imprimées.".split(" ");


// Les objets montrés sous le bouton du haut.
const showcase = ["urne-animal", "patte-chien", "patte-chat", "coeur-duo", "plaque-porte"].map((id) => persoById(id)!);

const files = [
  { ext: ".stl", use: "Le plus courant" },
  { ext: ".3mf", use: "Avec réglages" },
  { ext: ".obj", use: "Modèle 3D" },
  { ext: ".step", use: "Fichier CAO" },
];

const starts = [
  { icon: FileUp, title: "Sur mesure", text: "Un fichier STL, une photo ou des mesures. On s'occupe du reste.", href: "/demande?type=sur-mesure", cta: "Envoyer" },
  { icon: Lightbulb, title: "Votre projet", text: "Prototype, petite série, idée à concrétiser. Parlons-en.", href: "/demande?type=projet", cta: "Proposer" },
  { icon: ShoppingBag, title: "Boutique", text: "Des articles prêts à imprimer, en quelques clics.", href: "/boutique", cta: "Parcourir" },
];

export default async function Home() {
  // Mini boutique de l'accueil : les articles « mis en avant » dans le gestionnaire (3 au plus).
  const products = await getProducts();
  const picked = products.filter((p) => p.featured);
  const featured = [...picked, ...products.filter((p) => !p.featured && p.priceCents !== null)].slice(0, 6);
  return (
    <>
      <SetEspace espace="particulier" />
      {/* Bandeau court, puis la boutique tout de suite, comme sur les grandes boutiques. */}
      <section className="grid-bg relative overflow-hidden pb-10 pt-12 sm:pt-16">
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[320px] max-w-4xl animate-pulse rounded-full bg-fg/[0.05] blur-[140px] [animation-duration:6s]" />
        <Container className="relative text-center">
          <div className="animate-rise">
            <Eyebrow>
              <span className="mr-2 inline-block size-1.5 animate-pulse-dot rounded-full bg-emerald-400 align-middle" />
              Impression 3D à la demande
            </Eyebrow>
          </div>
          <h1 className="mx-auto mt-5 max-w-3xl text-[40px] font-medium leading-[1.05] tracking-tight sm:text-6xl">
            {title.map((w, i) => (
              <span
                key={i}
                className={`inline-block animate-rise ${i === 2 ? "bg-gradient-to-r from-accent-2 to-accent bg-clip-text text-transparent" : ""}`}
                style={{ animationDelay: `${120 + i * 110}ms` }}
              >
                {w}&nbsp;
              </span>
            ))}
          </h1>
          <div className="animate-rise [animation-delay:500ms]">
            <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-muted sm:text-base">
              Pattes, urnes, plaques, porte-clés : écrivez un prénom, choisissez vos couleurs et voyez l&apos;objet en 3D avant de commander.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <PrimaryLink href="#personnaliser">Commencer à personnaliser</PrimaryLink>
              <SecondaryLink href="/boutique">Voir la boutique</SecondaryLink>
            </div>
          </div>
          <ul className="mx-auto mt-8 flex max-w-4xl animate-rise justify-center gap-1 [animation-delay:650ms] sm:mt-10 sm:gap-3">
            {showcase.map((p, i) => (
              <li key={p.id} className={`w-1/3 sm:w-1/5 ${i > 2 ? "hidden sm:block" : ""}`}>
                <Link href={`/personnalisation/${p.id}`} className="group block rounded-xl py-2 focus-visible:outline-2 focus-visible:outline-accent">
                  {/* eslint-disable-next-line @next/next/no-img-element -- petite vignette déjà optimisée */}
                  <img
                    src={persoImage(p)}
                    alt=""
                    width={720}
                    height={540}
                    className="h-auto w-full drop-shadow-[0_18px_22px_rgb(0_0_0/0.55)] transition duration-500 group-hover:-translate-y-1.5"
                  />
                  <span className="mt-2 block text-[13px] text-muted transition group-hover:text-fg">{p.short}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Boutique : les rayons, puis une sélection d'articles. */}
      <section className="theme-light py-14 sm:py-16">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">Nos rayons</h2>
            <TextLink href="/boutique">Toute la boutique</TextLink>
          </div>
          {/* 7 rayons (l'Airsoft a sa bannière dessous) + la tuile Entreprises : grandes cases, 2 par ligne sur téléphone, 4 par ligne ensuite. */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {shopCategories.filter((c) => c.id !== "Airsoft").map((c) => {
              const Icon = categoryIcons[c.id];
              return (
                <Link
                  key={c.id}
                  href={shopHref(c.id)}
                  className="group flex min-h-40 flex-col rounded-2xl border border-line bg-panel-2 p-5 transition sm:min-h-48 sm:p-6 hover:-translate-y-0.5 hover:border-accent"
                >
                  <Icon size={30} strokeWidth={1.6} className="text-accent transition-transform group-hover:scale-110" aria-hidden />
                  <p className="mt-auto pt-6 text-lg font-medium tracking-tight sm:text-xl">{c.label}</p>
                  <p className="mt-1 text-[13px] leading-snug text-muted sm:text-sm">{c.text}</p>
                </Link>
              );
            })}
            <Link
              href="/entreprises"
              className="group flex min-h-40 flex-col rounded-2xl bg-[#0b0b0a] p-5 text-white sm:min-h-48 sm:p-6 transition hover:-translate-y-0.5 hover:ring-2 hover:ring-accent"
            >
              <Building2 size={30} strokeWidth={1.6} className="text-accent transition-transform group-hover:scale-110" aria-hidden />
              <p className="mt-auto flex items-center gap-1.5 pt-6 text-lg font-medium tracking-tight sm:text-xl">
                Entreprises
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </p>
              <p className="mt-1 text-[13px] leading-snug text-white/60 sm:text-sm">Prototypes, séries, objets à votre logo.</p>
            </Link>
          </div>

          {/* Univers Airsoft : bannière pleine largeur vers sa vitrine au style militaire. */}
          <Link
            href="/airsoft"
            className="group relative isolate mt-3 flex min-h-44 items-end overflow-hidden rounded-2xl border border-line bg-[#0c0e0a] p-6 text-[#ecebe2] sm:mt-4 sm:min-h-56 sm:p-8"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- photo libre de droit */}
            <img src="/airsoft/hero.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover object-[50%_35%] transition duration-500 group-hover:scale-[1.03]" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0c0e0a] via-[#0c0e0a]/80 to-transparent" />
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9aab63]">Nouveau · Univers airsoft</p>
              <p className="mt-2 text-3xl font-semibold uppercase leading-none tracking-tight sm:text-4xl">Équipé pour le terrain.</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-[#ecebe2]/75">
                Holsters Glock &amp; USP, porte-chargeurs, équipement
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </p>
            </div>
          </Link>

          <div className="mt-14 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">À la une</h2>
            <TextLink href="/boutique">Voir tous les articles ({products.length})</TextLink>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p, i) => (
              <ProductCard key={p.slug} product={p} index={i} showFavorite={false} />
            ))}
          </div>
        </Container>
      </section>

      {/* Catégorie Entreprises, juste sous la boutique. */}
      <section id="entreprises" className="py-16">
        <Container>
          <div className="grid items-center gap-8 rounded-2xl border border-line-strong bg-panel p-8 sm:p-10 md:grid-cols-[1fr_auto]">
            <div>
              <Eyebrow>
                <Building2 size={13} className="mr-1.5 inline align-[-2px] text-accent" aria-hidden />
                Entreprises
              </Eyebrow>
              <h2 className="mt-4 text-2xl font-medium tracking-tight sm:text-3xl">Vous êtes un professionnel ?</h2>
              <p className="mt-3 max-w-xl text-[15px] text-muted">
                Prototypes, petites séries, pièces de rechange et objets à votre logo, avec des prix dégressifs et une facture au nom
                de votre société.
              </p>
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-fg/80">
                <li>✓ Prix dégressifs</li>
                <li>✓ Facture à votre société</li>
                <li>✓ Fichiers confidentiels</li>
              </ul>
            </div>
            <PrimaryLink href="/entreprises">Découvrir l&apos;espace pro</PrimaryLink>
          </div>
        </Container>
      </section>

      <FilesMarquee />

      {/* Blanc */}
      <Manifesto />
      <HowItWorks />

      {/* Blanc : bento */}
      <section className="theme-light py-28">
        <Container>
          <div data-reveal>
            <SectionTitle eyebrow="Trois façons de commencer" title="Tout ce qu'il vous faut pour imprimer." />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {starts.map((t, i) => (
              <div key={t.title} data-reveal style={stagger(i)}>
                <Spotlight className="h-full p-6">
                  <span className="grid size-10 place-items-center rounded-lg border border-line bg-panel-2 transition-all duration-300 group-hover:rotate-6 group-hover:scale-110 group-hover:border-accent">
                    <t.icon size={18} className="text-accent" aria-hidden />
                  </span>
                  <h3 className="mt-6 text-lg font-medium tracking-tight">{t.title}</h3>
                  <p className="mt-2 text-sm text-muted">{t.text}</p>
                  <div className="relative mt-5">
                    <TextLink href={t.href}>{t.cta}</TextLink>
                  </div>
                </Spotlight>
              </div>
            ))}

            <div data-reveal style={stagger(3)}>
              <div className="flex h-full flex-col justify-between rounded-2xl bg-[#0b0b0a] p-6 text-white">
                <Mono className="text-white/50">Devis</Mono>
                <p className="mt-6 text-7xl font-medium tracking-tight">
                  <CountUp to={48} />
                  <span className="text-accent"> h</span>
                </p>
                <p className="mt-2 text-sm text-white/60">pour recevoir votre devis gratuit.</p>
              </div>
            </div>

            <div data-reveal style={stagger(4)} className="md:col-span-2">
              <Spotlight className="h-full p-6">
                <Mono>Fichiers acceptés</Mono>
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {files.map((f) => (
                    <div
                      key={f.ext}
                      className="rounded-lg border border-line bg-panel-2 p-3 transition-all duration-300 hover:-translate-y-1 hover:border-accent"
                    >
                      <p className="font-mono text-xl font-medium">{f.ext}</p>
                      <p className="mt-1 text-[12px] text-fg/80">{f.use}</p>
                    </div>
                  ))}
                </div>
                <div className="relative mt-5">
                  <TextLink href="/demande?type=sur-mesure">Pas de fichier ? Une photo suffit</TextLink>
                </div>
              </Spotlight>
            </div>
          </div>
        </Container>
      </section>

      {/* Noir : l'atelier de personnalisation complet (cible du bouton du haut). */}
      <section id="personnaliser" className="grid-bg relative overflow-clip py-24 sm:py-28">
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-3xl rounded-full bg-accent/[0.06] blur-[140px]" />
        <Container className="relative">
          <SectionTitle
            eyebrow="Personnalisation"
            title="Un prénom, et c'est le vôtre."
            intro="Choisissez un objet, écrivez le prénom, changez les couleurs. L'aperçu suit en direct."
          />
          <PersoStudio />
        </Container>
      </section>

      {/* Noir : pièces auto */}
      <section className="relative overflow-hidden border-t border-line py-28">
        <div className="pointer-events-none absolute -right-40 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full bg-fg/[0.05] blur-[120px]" />
        <Container className="relative grid items-center gap-16 md:grid-cols-2">
          <div data-reveal>
            <Eyebrow>Pièces auto</Eyebrow>
            <h2 className="mt-5 text-[34px] font-medium leading-[1.1] tracking-tight sm:text-5xl">
              La pièce introuvable, recréée.
            </h2>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-muted">
              Clips, caches, boutons, supports. Reproduits d&apos;après votre pièce cassée, solides et résistants à la
              chaleur de l&apos;habitacle.
            </p>
            <div className="mt-8">
              <PrimaryLink href="/demande?type=sur-mesure">Demander une pièce auto</PrimaryLink>
            </div>
          </div>
          <div data-reveal style={stagger(2, 100)} className="grid-bg rounded-2xl border border-line bg-panel px-8 py-14">
            <CarPartCard />
          </div>
        </Container>
      </section>

      {/* Blanc */}
      <Faq />
      {/* Noir */}
      <FinalCta />
    </>
  );
}
