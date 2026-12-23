import Link from "next/link";
import NewsletterForm from "@/components/NewsletterForm";
import { legalLinks } from "@/lib/legal";
import { nav, phoneHref, site } from "@/lib/site";

const link = "w-fit text-muted transition hover:text-fg";

export default function Footer() {
  return (
    <footer className="bg-panel text-[16px]">
      <div className="mx-auto grid w-full max-w-[1200px] grid-cols-[2fr_3fr] gap-x-6 gap-y-10 px-5 py-14 sm:grid-cols-2 sm:gap-x-10 sm:px-8 lg:grid-cols-[1.2fr_0.8fr_1fr_1.4fr] lg:py-16">
        <div className="col-span-2 lg:col-span-1">
          <Link href="/" className="rond inline-flex items-center gap-2.5 text-[21px] font-bold tracking-[-0.03em]" aria-label="Yris, accueil">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/yris-mark-transparent.svg" alt="" width={24} height={24} className="h-6 w-auto" />
            Yris
          </Link>
          <p className="mt-4 max-w-[24ch] text-muted">Des objets imprimés en 3D dans notre atelier, à votre nom ou sur mesure.</p>
        </div>
        <nav aria-label="Pied de page" className="flex flex-col gap-3">
          {nav.map((l) => (
            <Link key={l.href} href={l.href} className={link}>
              {l.label}
            </Link>
          ))}
          <Link href="/airsoft" className={link}>
            Airsoft
          </Link>
        </nav>
        <div className="flex flex-col gap-3">
          <a href={phoneHref} className={link}>
            {site.phone}
          </a>
          <a href={`mailto:${site.email}`} className={link}>
            {site.email}
          </a>
          <Link href="/signaler" className={link}>
            Signaler un problème
          </Link>
          <Link href="/compte" className={link}>
            Suivre ma commande
          </Link>
        </div>
        <div className="col-span-2 lg:col-span-1">
          <NewsletterForm />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 border-t border-line px-5 py-7 text-[14px] text-muted sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-x-5 gap-y-1.5">
          <span>
            © {new Date().getFullYear()} {site.name} Studio
          </span>
          {legalLinks.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-fg">
              {l.label}
            </Link>
          ))}
        </div>
        {/* Petit jeu : le prénom « Yris » fait passer les objets en filament irisé. */}
        <p>Un filament secret se cache ici. Un indice : écrivez notre nom sur un objet.</p>
      </div>
    </footer>
  );
}
