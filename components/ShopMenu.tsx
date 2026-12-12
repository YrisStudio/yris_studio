"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Crosshair, PenTool, ShoppingBag, Sparkles } from "lucide-react";

// Entrées du menu « Boutique » : la boutique est une seule grille, le menu présente ses grandes portes d'entrée.
const entries = [
  { href: "/boutique", icon: ShoppingBag, title: "Toute la boutique", text: "Tous nos articles, prêts à imprimer." },
  { href: "/airsoft", icon: Crosshair, title: "Univers Airsoft", text: "Holsters Glock & USP, porte-chargeurs." },
  { href: "/personnalisation", icon: Sparkles, title: "Personnalisation", text: "Votre prénom ou votre texte, en direct." },
  { href: "/demande?type=sur-mesure", icon: PenTool, title: "Sur mesure", text: "Une pièce, une idée : devis sous 48 h." },
] as const;

// Deux vignettes photo à droite du menu (images statiques du site).
const highlights = [
  { href: "/airsoft", src: "/airsoft/hero.webp", tag: "Nouveau", title: "Équipé pour le terrain", dark: true },
  { href: "/boutique", src: "/produits/buste-oiseaux-1.webp", tag: "À la une", title: "Déco & objets d'art", dark: false },
] as const;

// « Boutique » dans l'en-tête : panneau déroulant avec les entrées principales et deux vignettes.
// S'ouvre au survol (ordinateur) ou au clic / clavier ; se ferme en changeant de page, avec Échap ou en cliquant ailleurs.
export function ShopMenu({ active }: { active: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Menu ouvert par le survol : le premier clic sur « Boutique » le garde ouvert au lieu de le refermer.
  const openedByHover = useRef(false);

  // Nouvelle page : on referme (un clic sur un lien du menu referme aussi, voir onClick plus bas).
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) {
    setSeen(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const enter = () => {
    if (timer.current) clearTimeout(timer.current);
    if (!open) openedByHover.current = true;
    setOpen(true);
  };
  const toggle = () => {
    if (open && openedByHover.current) {
      openedByHover.current = false;
      return;
    }
    openedByHover.current = false;
    setOpen(!open);
  };
  const leave = () => {
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  return (
    <div ref={ref} onMouseEnter={enter} onMouseLeave={leave} className="flex h-16 items-center">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="menu-boutique"
        className={`inline-flex items-center gap-1 transition-colors hover:text-white ${active || open ? "text-white" : ""}`}
      >
        Boutique
        <ChevronDown size={14} className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {/* Toujours présent pour l'animation d'ouverture ; invisible et inerte quand il est fermé. */}
      <div
        id="menu-boutique"
        inert={!open}
        onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
        className={`absolute inset-x-0 top-full border-b border-line bg-bg shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] backdrop-blur-xl transition duration-200 ${
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"
        }`}
      >
        <div className="mx-auto grid w-full max-w-[1120px] gap-6 whitespace-normal px-6 py-7 lg:grid-cols-[1fr_1.1fr]">
          <ul className="grid grid-cols-2 gap-2">
            {entries.map((e) => (
              <li key={e.href}>
                <Link href={e.href} className="group flex h-full gap-3 rounded-xl border border-transparent p-3.5 transition hover:border-line hover:bg-fg/[0.04]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-panel-2 text-accent transition group-hover:border-accent/50 group-hover:shadow-[0_0_20px_-4px_rgb(74_222_128/0.5)]">
                    <e.icon size={18} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1 font-medium text-fg">
                      {e.title}
                      <ArrowRight size={13} className="-translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted">{e.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden grid-cols-2 gap-3 lg:grid">
            {highlights.map((h) => (
              <Link key={h.title} href={h.href} className="group relative isolate flex min-h-44 items-end overflow-hidden rounded-xl border border-line p-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- images statiques du site */}
                <img src={h.src} alt="" className="absolute inset-0 -z-20 size-full object-cover transition duration-500 group-hover:scale-105" />
                <div className={`absolute inset-0 -z-10 bg-gradient-to-t ${h.dark ? "from-[#0c0e0a] via-[#0c0e0a]/50" : "from-black/80 via-black/25"} to-transparent`} />
                <div>
                  <span className={`font-mono text-[10.5px] uppercase tracking-[0.18em] ${h.dark ? "text-[#9aab63]" : "text-accent"}`}>{h.tag}</span>
                  <p className="mt-1 flex items-center gap-1.5 font-medium text-white">
                    {h.title}
                    <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Version téléphone : les mêmes entrées, dépliables dans le menu.
export function ShopMenuMobile({ onNavigate }: { onNavigate: () => void }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-2xl font-medium tracking-tight">
        Boutique
        <ChevronDown size={22} className="text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="grid gap-1 pb-4">
        {entries.map((e) => (
          <li key={e.href}>
            <Link href={e.href} onClick={onNavigate} className="flex items-center gap-3 rounded-xl p-2.5 active:bg-fg/[0.05]">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-panel-2 text-accent">
                <e.icon size={18} aria-hidden />
              </span>
              <span>
                <span className="block text-lg font-medium">{e.title}</span>
                <span className="block text-[13px] text-muted">{e.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
