import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Crosshair, Shield, Users, Wrench } from "lucide-react";
import { ProductCard } from "@/components/sections";
import { Container } from "@/components/ui";
import { tactical } from "@/lib/fonts";
import { getProducts } from "@/lib/products";
import { shopCategories } from "@/lib/site";

export const metadata: Metadata = {
  title: "Airsoft",
  description: "Holsters compatibles Glock 17, 18, 19 et USP, porte-chargeurs et équipement airsoft imprimés en 3D en France, à l'unité ou aux couleurs de votre équipe.",
};

// Vitrine de l'univers Airsoft : même boutique, mais style sombre militaire (.theme-airsoft).
// Rafraîchie toutes les 5 minutes, comme la boutique.
export const revalidate = 300;

const airsoft = shopCategories.find((c) => c.id === "Airsoft")!;
const subIcons = { holsters: Shield, "porte-chargeurs": Crosshair, equipement: Wrench, equipe: Users } as const;
// Ce que couvre chaque catégorie : présentation seulement, les articles sont listés plus bas.
const subTexts = {
  holsters: "Compatibles Glock 17, 18, 19 et USP. Ceinture ou Molle, droitier ou gaucher.",
  "porte-chargeurs": "Simples ou doubles, pour chargeurs Glock et USP.",
  equipement: "Clips Molle, porte-lampe, porte-radio, petits accessoires de terrain.",
  equipe: "Nom d'équipe, indicatif ou logo, coloris assortis pour tout le groupe.",
} as const;

export default async function AirsoftPage() {
  const products = (await getProducts()).filter((p) => p.category === "Airsoft");

  return (
    <div className={`theme-airsoft ${tactical.variable}`}>
      {/* Bandeau : photo de terrain assombrie, titre en capitales condensées. */}
      <section className="relative isolate overflow-hidden border-b border-line">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo libre de droit, servie telle quelle */}
        <img src="/airsoft/hero.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover object-[50%_35%]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-bg via-bg/85 to-bg/30" />
        <div className="grid-bg absolute inset-0 -z-10 opacity-60" />
        <Container className="py-20 sm:py-32">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">Yris Studio · Division airsoft</p>
          <h1 className="mt-5 max-w-xl text-5xl leading-[0.95] sm:text-7xl">
            Équipé pour
            <br />
            le terrain.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-fg/80">
            Holsters compatibles Glock 17, 18, 19 et USP, porte-chargeurs et accessoires, imprimés en 3D en France. À l&apos;unité ou
            aux couleurs de votre équipe.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#equipement" className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold uppercase tracking-wider text-on-accent transition hover:brightness-110">
              Voir l&apos;équipement <ArrowRight size={15} aria-hidden />
            </Link>
            <Link
              href="/demande?type=sur-mesure&perso=Airsoft%20%E2%80%94%20commande%20%C3%A9quipe%20%3A%20"
              className="inline-flex items-center gap-2 rounded-md border border-line-strong px-5 py-3 text-sm font-semibold uppercase tracking-wider transition hover:border-accent"
            >
              Commande équipe
            </Link>
          </div>
          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line font-mono text-[11px] uppercase tracking-wider">
            {[
              ["Matière", "PETG / PLA+"],
              ["Coloris", "Noir · Olive · Coyote"],
              ["Délai", "5 à 7 jours"],
            ].map(([k, v]) => (
              <div key={k} className="bg-bg/80 px-3 py-3 backdrop-blur">
                <dt className="text-muted">{k}</dt>
                <dd className="mt-1 text-fg">{v}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* Sous-rayons. */}
      <section className="grid-bg py-16">
        <Container>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl sm:text-4xl">Catégories</h2>
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">Réf. YS-AS</span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {airsoft.subs.map((s, i) => {
              const Icon = subIcons[s.slug];
              return (
                <div key={s.slug} className="flex min-h-40 flex-col rounded-md border border-line bg-panel-2 p-5 sm:min-h-48 sm:p-6">
                  <div className="flex items-start justify-between">
                    <Icon size={28} strokeWidth={1.5} className="text-accent" aria-hidden />
                    <span className="font-mono text-[10.5px] text-muted">0{i + 1}</span>
                  </div>
                  <h3 className="mt-auto pt-6 text-xl sm:text-2xl">{s.label}</h3>
                  <p className="mt-1 text-[13px] leading-snug text-muted sm:text-sm">{subTexts[s.slug]}</p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Articles du rayon. */}
      <section id="equipement" className="scroll-mt-20 border-t border-line py-16">
        <Container>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl sm:text-4xl">Équipement</h2>
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              {products.length} article{products.length > 1 ? "s" : ""}
            </span>
          </div>
          {products.length ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} showFavorite={false} />
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-md border border-dashed border-line-strong p-8 text-center text-muted">
              Premiers articles bientôt disponibles. Une demande précise ? Écrivez-nous.
            </p>
          )}
        </Container>
      </section>

      {/* Commande équipe. */}
      <section className="border-t border-line py-16">
        <Container className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">Sur mesure</p>
            <h2 className="mt-4 text-4xl sm:text-5xl">Aux couleurs de votre équipe.</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-fg/80">
              Nom d&apos;équipe ou indicatif sur les holsters, plaques et patchs, coloris assortis pour tout le groupe. Dites-nous
              ce qu&apos;il vous faut, on vous répond sous 48 h avec un prix.
            </p>
            <Link
              href="/demande?type=sur-mesure&perso=Airsoft%20%E2%80%94%20commande%20%C3%A9quipe%20%3A%20"
              className="mt-6 inline-flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold uppercase tracking-wider text-on-accent transition hover:brightness-110"
            >
              Demander un devis équipe <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- photo libre de droit */}
          <img src="/airsoft/equipement.webp" alt="Joueur d'airsoft équipé, vu de dos" className="aspect-[4/3] w-full rounded-md border border-line object-cover" />
        </Container>
      </section>

      <p className="border-t border-line py-6 text-center font-mono text-[10.5px] uppercase tracking-wider text-muted">
        Accessoires pour répliques airsoft uniquement · Photos d&apos;ambiance libres de droit
      </p>
    </div>
  );
}
