import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import NameInput from "@/components/NameInput";
import PersoCard from "@/components/PersoCard";
import { Container } from "@/components/ui";
import { persoProducts, rayons } from "@/lib/perso";

export const metadata: Metadata = {
  title: "Personnaliser",
  description: "Des objets imprimés en 3D à votre nom : écrivez un prénom, choisissez les couleurs, l'aperçu change en direct.",
};

export default function PersonnalisationPage() {
  return (
    <Container className="pb-24 pt-10 sm:pt-16">
      <div className="grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 className="titre text-[42px] sm:text-[68px]">Tout, à votre nom.</h1>
          <p className="mt-4 max-w-xl text-[18px] text-muted">Écrivez un prénom : il s&apos;installe tout de suite sur les objets.</p>
        </div>
        <NameInput id="prenom-galerie" className="h-16 w-full rounded-full border border-line-strong px-7 text-[22px] transition focus:border-fg focus:ring-3 focus:ring-fg/10" />
      </div>

      <div className="mt-14 space-y-20 sm:mt-20">
        {rayons.map((r) => {
          const items = persoProducts.filter((p) => p.rayon === r.id), star = items.find((p) => p.star)!, others = items.filter((p) => p !== star);
          return (
            <section key={r.id} id={r.id.toLowerCase()} className="scroll-mt-24">
              <h2 className="titre mb-6 text-[28px] sm:text-[34px]">{r.label}</h2>
              {others.length ? (
                // L'objet vedette en grand, les autres à côté, deux par deux.
                <div className="grid gap-x-5 gap-y-8 lg:grid-cols-2">
                  <PersoCard product={star} big grow={others.length > 1} />
                  <div className={`grid gap-x-5 gap-y-8 ${others.length > 1 ? "grid-cols-2" : ""}`}>
                    {others.map((p) => (
                      <PersoCard key={p.id} product={p} big={others.length === 1} grow={others.length > 1} />
                    ))}
                  </div>
                </div>
              ) : (
                <PersoCard product={star} big />
              )}
            </section>
          );
        })}
      </div>

      <Link href="/demande" className="group mt-20 flex flex-wrap items-center justify-between gap-4 rounded-tile bg-panel px-7 py-8 transition hover:bg-[#eceeed] sm:px-10">
        <span>
          <span className="titre block text-[24px]">Vous ne trouvez pas le vôtre ?</span>
          <span className="mt-1 block text-muted">Un autre objet, un logo, une forme précise : le devis est gratuit, sous 48 heures.</span>
        </span>
        <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />
      </Link>
    </Container>
  );
}
