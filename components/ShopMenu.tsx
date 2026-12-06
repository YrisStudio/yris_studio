"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Sparkles } from "lucide-react";
import { categoryIcons } from "@/components/Art";
import { shopCategories, shopHref } from "@/lib/site";

// « Boutique » dans l'en-tête : un menu déroulant avec tous les rayons et sous-rayons, comme sur les grandes boutiques.
// S'ouvre au survol (ordinateur) ou au clic / clavier ; se ferme en changeant de page, avec Échap ou en cliquant ailleurs.
export function ShopMenu({ active }: { active: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    setOpen(true);
  };
  const leave = () => {
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  return (
    <div ref={ref} onMouseEnter={enter} onMouseLeave={leave} className="flex h-16 items-center">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="menu-boutique"
        className={`inline-flex items-center gap-1 transition-colors hover:text-white ${active || open ? "text-white" : ""}`}
      >
        Boutique
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div
          id="menu-boutique"
          onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
          className="absolute inset-x-0 top-full border-b border-line bg-bg shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] backdrop-blur-xl">
          <div className="mx-auto grid w-full max-w-[1120px] grid-cols-3 gap-x-8 gap-y-7 px-6 py-8 lg:grid-cols-6">
            {shopCategories.map((c) => {
              const Icon = categoryIcons[c.id];
              return (
                <div key={c.id} className="min-w-0 whitespace-normal">
                  <Link href={shopHref(c.id)} className="group inline-flex items-center gap-2 font-medium text-fg hover:text-accent">
                    <Icon size={16} className="text-accent" aria-hidden />
                    {c.label}
                  </Link>
                  <ul className="mt-3 space-y-2 text-[13.5px] text-muted">
                    {c.subs.map((s) => (
                      <li key={s.slug}>
                        <Link href={shopHref(c.id, s.slug)} className="hover:text-fg">
                          {s.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <div className="border-t border-line">
            <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm">
              <Link href="/boutique" className="font-medium text-fg hover:text-accent">
                Tout voir dans la boutique →
              </Link>
              <Link href="/personnalisation" className="inline-flex items-center gap-1.5 text-muted hover:text-fg">
                <Sparkles size={14} className="text-accent" aria-hidden />
                Personnaliser avec un prénom
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Version téléphone : rayons dépliables dans le menu.
export function ShopMenuMobile({ onNavigate }: { onNavigate: () => void }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-2xl font-medium tracking-tight">
        Boutique
        <ChevronDown size={22} className="text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pb-4">
        <Link href="/boutique" onClick={onNavigate} className="block py-2 font-medium text-accent">
          Tout voir
        </Link>
        {shopCategories.map((c) => (
          <details key={c.id} className="group/cat">
            <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-lg">
              {c.label}
              <ChevronDown size={18} className="text-muted transition-transform group-open/cat:rotate-180" aria-hidden />
            </summary>
            <ul className="mb-2 ml-3 border-l border-line pl-4">
              <li>
                <Link href={shopHref(c.id)} onClick={onNavigate} className="block py-1.5 text-[15px] text-fg">
                  Tout {c.label.toLowerCase()}
                </Link>
              </li>
              {c.subs.map((s) => (
                <li key={s.slug}>
                  <Link href={shopHref(c.id, s.slug)} onClick={onNavigate} className="block py-1.5 text-[15px] text-muted">
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </details>
  );
}
