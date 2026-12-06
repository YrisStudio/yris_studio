import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, UserRound } from "lucide-react";
import { Container } from "@/components/ui";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `${site.name} · ${site.tagline}` },
  description: site.description,
};

// Accueil : le visiteur choisit son espace, Particulier ou Entreprise.
const choices = [
  {
    href: "/particuliers",
    Icon: UserRound,
    label: "Particulier",
    text: "Pièces auto, objets du quotidien, cadeaux personnalisés et pièces sur mesure.",
    points: ["Boutique en ligne", "Personnalisation au prénom", "Devis gratuit sous 48 h"],
  },
  {
    href: "/entreprises",
    Icon: Building2,
    label: "Entreprise",
    text: "Prototypes, petites séries, pièces de rechange, outillage et objets à votre logo.",
    points: ["Prix dégressifs", "Facture à votre société", "Fichiers confidentiels"],
  },
] as const;

export default function Home() {
  return (
    <section className="grid-bg relative flex min-h-[calc(100dvh-4rem)] items-center overflow-hidden py-10 sm:py-20">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[420px] max-w-4xl rounded-full bg-fg/[0.05] blur-[140px]" />
      <Container className="relative">
        <div className="animate-rise text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/yris-mark-transparent.svg" alt="" width={44} height={44} className="mx-auto h-9 w-auto sm:h-11" />
          <h1 className="mx-auto mt-5 max-w-2xl text-[36px] font-medium leading-[1.05] tracking-tight sm:text-6xl">
            Bienvenue chez{" "}
            <span className="bg-gradient-to-r from-accent-2 to-accent bg-clip-text text-transparent">Yris.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-muted sm:text-base">
            L&apos;impression 3D à la demande. Pour commencer, dites-nous qui vous êtes.
          </p>
        </div>

        <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:mt-14 sm:gap-4 sm:grid-cols-2">
          {choices.map(({ href, Icon, label, text, points }, i) => (
            <Link
              key={href}
              href={href}
              className="group relative flex animate-rise flex-col rounded-2xl border border-line-strong bg-panel p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-accent hover:shadow-[0_30px_80px_-30px_rgb(0_0_0/0.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-8"
              style={{ animationDelay: `${200 + i * 120}ms` }}
            >
              <span className="hidden size-12 place-items-center rounded-xl sm:grid border border-line bg-panel-2 transition-all duration-300 group-hover:scale-110 group-hover:border-accent">
                <Icon size={22} className="text-accent" aria-hidden />
              </span>
              <span className="text-sm text-muted sm:mt-6">Je suis un</span>
              <span className="text-3xl font-medium tracking-tight">{label}</span>
              <span className="mt-2 text-sm leading-relaxed text-muted sm:mt-3">{text}</span>
              <ul className="mt-5 hidden space-y-1.5 text-sm text-fg/80 sm:block">
                {points.map((p) => (
                  <li key={p}>✓ {p}</li>
                ))}
              </ul>
              <span className="mt-5 inline-flex items-center gap-2 self-start sm:mt-7 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-on-accent transition-all group-hover:gap-3">
                Entrer
                <ArrowRight size={16} aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
