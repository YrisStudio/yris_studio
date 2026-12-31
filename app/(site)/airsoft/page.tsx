import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Crosshair, Shield, Users, Wrench } from "lucide-react";
import { ProductCard } from "@/components/sections";
import { Container, lineBtn, PrimaryLink } from "@/components/ui";
import { tactical } from "@/lib/fonts";
import { getProducts } from "@/lib/products";
import { AIRSOFT, shopCategories } from "@/lib/site";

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
  if (!AIRSOFT) redirect("/boutique");
  const products = (await getProducts()).filter((p) => p.category === "Airsoft");

  const team = "/demande?type=sur-mesure&perso=Airsoft%20%E2%80%94%20commande%20%C3%A9quipe%20%3A%20";

  return (
    <div className={`theme-airsoft ${tactical.variable}`}>
      {/* Bandeau : photo de terrain assombrie, titre en capitales condensées. */}
      <section className="relative isolate overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo libre de droit, servie telle quelle */}
        <img src="/airsoft/hero.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover object-[45%_25%]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-bg via-bg/70 to-bg/10 sm:bg-gradient-to-r sm:via-bg/75" />
        <Container className="flex min-h-[600px] flex-col justify-end pb-14 pt-52 sm:min-h-[640px] sm:justify-center sm:py-24">
          <h1 className="text-[60px] leading-[0.9] sm:text-[104px]">
            Équipé pour
            <br />
            le terrain.
          </h1>
          <p className="mt-5 max-w-md text-[18px] leading-relaxed text-fg/85">
            Holsters, porte-chargeurs et accessoires imprimés en 3D en France. À l&apos;unité, ou aux couleurs de votre équipe.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <PrimaryLink href="#equipement">Voir l&apos;équipement</PrimaryLink>
            <Link href={team} className={lineBtn}>
              Commande d&apos;équipe
            </Link>
          </div>
        </Container>
      </section>

      {/* Articles du rayon. */}
      <section id="equipement" className="scroll-mt-16 pt-16 sm:pt-24">
        <Container>
          <h2 className="text-[38px] leading-none sm:text-[56px]">Équipement</h2>
          <p className="mt-3 text-muted">En PETG ou PLA+, noir, olive ou coyote. Prêt en 5 à 7 jours.</p>
          {products.length ? (
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
              {products.map((p) => (
                <li key={p.slug}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-8 rounded-tile bg-panel p-8 text-center text-muted">Premiers articles bientôt disponibles. Une demande précise ? Écrivez-nous.</p>
          )}
        </Container>
      </section>

      {/* Ce qui se fabrique aussi sur demande. */}
      <section className="pt-20 sm:pt-28">
        <Container>
          <h2 className="text-[38px] leading-none sm:text-[56px]">Ce qu&apos;on fabrique</h2>
          <dl className="mt-8 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {airsoft.subs.map((s) => {
              const Icon = subIcons[s.slug];
              return (
                <div key={s.slug} className="border-t border-line-strong py-6">
                  <Icon size={28} strokeWidth={1.5} className="text-accent" aria-hidden />
                  <dt className="mt-5 text-[19px] font-semibold">{s.label}</dt>
                  <dd className="mt-1.5 text-muted">{subTexts[s.slug]}</dd>
                </div>
              );
            })}
          </dl>
        </Container>
      </section>

      {/* Commande équipe. */}
      <section className="py-20 sm:py-28">
        <Container className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-[42px] leading-[0.95] sm:text-[64px]">Aux couleurs de votre équipe.</h2>
            <p className="mt-5 max-w-md text-[18px] leading-relaxed text-fg/85">
              Nom d&apos;équipe ou indicatif sur les holsters, plaques et patchs, coloris assortis pour tout le groupe. Dites-nous ce qu&apos;il vous faut, on vous
              répond sous 48 heures avec un prix.
            </p>
            <div className="mt-7">
              <PrimaryLink href={team}>Demander un devis</PrimaryLink>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- photo libre de droit */}
          <img src="/airsoft/equipement.webp" alt="Joueur d'airsoft équipé, vu de dos" loading="lazy" className="aspect-[4/3] w-full rounded-tile object-cover" />
        </Container>
      </section>

      <p className="border-t border-line px-5 py-6 text-center text-[14px] text-muted">Accessoires pour répliques d&apos;airsoft uniquement. Photos d&apos;ambiance libres de droit.</p>
    </div>
  );
}
