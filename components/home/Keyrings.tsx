import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PersoCard from "@/components/PersoCard";
import { SectionTitle } from "@/components/ui";
import { persoById } from "@/lib/perso";

const IDS = ["porte-cles", "chaine", "patte-chien", "patte-chat"];

// Les porte-clés, en premier sur l'accueil : le prénom du visiteur est déjà dessus.
export default function Keyrings() {
  return (
    <section id="porte-cles" className="scroll-mt-24">
      <SectionTitle title="Des porte-clés à votre nom" intro="Un prénom, vos couleurs, et une patte pour ceux qui en ont quatre. Le devis est gratuit." link={{ href: "/personnalisation#accessoires", label: "Tous les porte-clés" }} />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
        {IDS.map((id) => (
          <li key={id}>
            <PersoCard product={persoById(id)!} />
          </li>
        ))}
      </ul>
      <Link
        href={`/demande?type=projet&perso=${encodeURIComponent("Des porte-clés en plusieurs exemplaires. Combien, pour quand, et ce qu'il faut écrire dessus : ")}`}
        className="group mt-8 flex flex-wrap items-center justify-between gap-4 rounded-tile bg-panel px-7 py-7 transition hover:bg-[#eceeed] focus-visible:outline-3 focus-visible:outline-accent sm:px-9"
      >
        <span>
          <span className="titre block text-[22px]">Il vous en faut dix, ou cent ?</span>
          <span className="mt-1 block text-muted">Un club, un mariage, une équipe, un commerce : un prénom différent sur chacun, ou votre logo.</span>
        </span>
        <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />
      </Link>
    </section>
  );
}
