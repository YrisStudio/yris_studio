import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Container, Eyebrow } from "@/components/ui";
import { occasions, persoById, persoImage, persoProducts } from "@/lib/perso";
import { formatPrice } from "@/lib/site";

export const metadata: Metadata = {
  title: "Personnalisation",
  description: "Des objets imprimés en 3D à votre nom : écrivez votre texte, choisissez les couleurs, l'aperçu change en direct.",
};

export default async function PersonnalisationPage({ searchParams }: { searchParams: Promise<{ modele?: string }> }) {
  // Anciens liens /personnalisation?modele=plaque : vers la page du modèle.
  const { modele } = await searchParams;
  if (modele && persoById(modele)) redirect(`/personnalisation/${modele}`);

  const groups = occasions.map((o) => ({ ...o, items: persoProducts.filter((p) => p.occasion === o.id) })).filter((g) => g.items.length);

  return (
    <section className="grid-bg relative overflow-hidden pb-24 pt-10 sm:pt-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-3xl rounded-full bg-fg/[0.05] blur-[140px]" />
      <Container className="relative">
        <div className="mb-10 text-center sm:mb-14 animate-rise">
          <Eyebrow>Personnalisation</Eyebrow>
          <h1 className="mt-6 text-4xl font-medium tracking-tight sm:text-6xl">À votre nom.</h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] text-muted">
            Choisissez un objet, écrivez votre texte et vos couleurs : l&apos;aperçu change en direct, et on l&apos;imprime pour vous.
          </p>
        </div>
        <div className="space-y-12">
          {groups.map((g) => (
            <div key={g.id}>
              <h2 className="mb-4 font-mono text-[12px] uppercase tracking-wider text-muted">{g.label}</h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {g.items.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/personnalisation/${p.id}`}
                      className="group flex h-full flex-col rounded-2xl border border-line-strong bg-panel p-3 pb-6 transition hover:border-accent/60"
                    >
                      <span className="mb-5 block overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_40%,#3a3a37,#1d1d1b_75%)]">
                        {/* eslint-disable-next-line @next/next/no-img-element -- petite vignette déjà optimisée */}
                        <img src={persoImage(p)} alt="" width={720} height={540} className="h-auto w-full transition duration-500 group-hover:scale-105" />
                      </span>
                      <span className="flex items-baseline justify-between gap-3 px-3">
                        <span className="text-lg font-medium tracking-tight">{p.name}</span>
                        <span className="font-mono text-sm text-accent-2">{formatPrice(p.priceCents)}</span>
                      </span>
                      <span className="mt-2 flex-1 px-3 text-[14px] text-muted">{p.text}</span>
                      <span className="mt-5 inline-flex items-center gap-1.5 px-3 text-sm text-fg/80 group-hover:text-fg">
                        Personnaliser <ArrowRight size={15} aria-hidden className="transition group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-14 text-center text-sm text-muted">
          Un autre objet, un logo, une forme précise ?{" "}
          <Link href="/demande?type=sur-mesure" className="text-accent-2 underline-offset-4 hover:underline">
            Demandez un devis gratuit
          </Link>
          .
        </p>
      </Container>
    </section>
  );
}
