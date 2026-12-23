import Link from "next/link";
import { ChevronRight } from "lucide-react";

// Briques du site public : largeur de page, boutons, titres.

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1200px] px-5 sm:px-8 ${className}`}>{children}</div>;
}

const btn =
  "rond inline-flex min-h-12 items-center justify-center gap-2 rounded-btn px-6 py-3 text-[16px] font-semibold tracking-[-0.01em] transition duration-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
// Le vert vif est réservé à l'action principale de l'écran ; tout le reste est discret.
export const mainBtn = `${btn} bg-cta text-on-cta hover:brightness-95`;
export const quietBtn = `${btn} bg-panel text-fg hover:bg-line`;
export const lineBtn = `${btn} border border-line-strong bg-panel-2 text-fg hover:border-fg`;

export function PrimaryLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={`${mainBtn} ${className}`}>
      {children}
    </Link>
  );
}

export function SecondaryLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={`${quietBtn} ${className}`}>
      {children}
    </Link>
  );
}

export function TextLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={`rond group inline-flex items-center gap-0.5 text-[16px] font-semibold text-accent underline-offset-4 hover:underline ${className}`}>
      {children}
      <ChevronRight size={18} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

// Titre de section : à gauche, avec un lien facultatif à droite.
export function SectionTitle({ title, intro, link }: { title: React.ReactNode; intro?: React.ReactNode; link?: { href: string; label: string } }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 sm:mb-10">
      <div className="max-w-2xl">
        <h2 className="titre text-[34px] sm:text-[52px]">{title}</h2>
        {intro && <p className="mt-3 max-w-xl text-[17px] leading-relaxed text-muted">{intro}</p>}
      </div>
      {link && <TextLink href={link.href}>{link.label}</TextLink>}
    </div>
  );
}

// Champs de formulaire du site public.
export const fieldCls =
  "w-full rounded-2xl border border-line-strong bg-panel-2 px-4 py-3 text-[16px] text-fg outline-none transition placeholder:text-muted/70 focus:border-fg focus:ring-3 focus:ring-fg/10 aria-[invalid=true]:border-red-600";
export const labelCls = "mb-1.5 block text-[15px] font-medium text-fg";
