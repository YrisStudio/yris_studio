import Link from "next/link";
import NewsletterForm from "@/components/NewsletterForm";
import { legalLinks } from "@/lib/legal";
import { nav, phoneHref, site } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="border-t border-line text-sm text-muted">
      <div className="mx-auto grid w-full max-w-[1120px] gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.4fr] sm:px-6">
        <div>
          <Link href="/" className="inline-flex items-center gap-3 text-fg" aria-label="Yris, accueil">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/yris-mark-transparent.svg" alt="" width={32} height={32} className="h-8 w-auto" />
            <span className="font-mono text-base font-medium tracking-[0.3em]">YRIS</span>
          </Link>
          <p className="mt-4 max-w-xs">{site.tagline}. Pièces auto, objets du quotidien, prototypes.</p>
        </div>
        <nav aria-label="Pied de page" className="flex flex-col gap-2.5">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-fg">
              {item.label}
            </Link>
          ))}
          <Link href="/entreprises" className="hover:text-fg">Entreprises</Link>
          <Link href="/demande" className="hover:text-fg">Demander un devis</Link>
        </nav>
        <div className="flex flex-col gap-2.5">
          <a href={`mailto:${site.email}`} className="hover:text-fg">{site.email}</a>
          <a href={phoneHref} className="hover:text-fg">{site.phone}</a>
          <Link href="/signaler" className="hover:text-fg">Signaler un problème</Link>
        </div>
        <NewsletterForm />
      </div>
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-2 border-t border-line px-5 py-6 text-xs sm:flex-row sm:justify-between sm:px-6">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <p>© {new Date().getFullYear()} {site.name}</p>
          {legalLinks.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-fg">
              {l.label}
            </Link>
          ))}
        </div>
        <p>Paiement sécurisé par carte. Les pièces sur mesure font l&apos;objet d&apos;un devis gratuit.</p>
      </div>
    </footer>
  );
}
