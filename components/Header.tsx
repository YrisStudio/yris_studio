"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, UserRound, X } from "lucide-react";
import ThemeButton from "@/components/ThemeButton";
import { mainBtn } from "@/components/ui";
import { cartCount, setCartOpen, useCart } from "@/lib/cart";
import { useEspace } from "@/lib/espace";
import { createClient } from "@/lib/supabase/client";
import { AIRSOFT, nav, phoneHref, proQuoteHref, site } from "@/lib/site";

const icon = "relative grid size-11 place-items-center rounded-full transition hover:bg-fg/[0.06] focus-visible:outline-3 focus-visible:outline-accent";

// Le panier est toujours là : il s'ouvre dans un panneau, sans quitter la page.
function CartButton() {
  const count = cartCount(useCart());
  const pathname = usePathname();
  const body = (
    <>
      <ShoppingBag size={22} strokeWidth={1.8} aria-hidden />
      {count > 0 && (
        // La clé relance l'animation à chaque changement de quantité.
        <span key={count} className="rond absolute right-0.5 top-0.5 grid min-w-5 animate-[badge_0.4s_cubic-bezier(0.34,1.56,0.64,1)] place-items-center rounded-full bg-cta px-1 text-[12px] font-bold leading-5 text-on-cta tabular-nums">
          {count}
        </span>
      )}
    </>
  );
  const label = count ? `Panier, ${count} article${count > 1 ? "s" : ""}` : "Panier, vide";
  return pathname === "/panier" ? (
    <Link href="/panier" aria-label={label} className={icon}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={() => setCartOpen(true)} aria-label={label} className={icon}>
      {body}
    </button>
  );
}

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loggedIn = useLoggedIn(pathname);
  // Un professionnel (dernier espace visité) arrive sur le devis entreprise.
  const pro = useEspace() === "entreprise";
  const links = nav.map((l) => (l.href === "/demande" && pro ? { ...l, href: proQuoteHref() } : l));
  const account = loggedIn ? { href: "/compte", label: "Mon compte" } : { href: `/connexion?next=${encodeURIComponent(pathname)}`, label: "Connexion" };
  const current = (href: string) => (pathname.startsWith(href.split(/[?#]/)[0]) ? "page" : undefined);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  // Menu ouvert : la page derrière ne défile pas.
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <header className={`sticky top-0 z-40 border-b transition-colors duration-300 ${open ? "border-transparent bg-bg" : `bg-bg/90 backdrop-blur-xl ${scrolled ? "border-line" : "border-transparent"}`}`}>
      {/* Trois colonnes (1fr · auto · 1fr) : les liens restent centrés sur la page. */}
      <div className="mx-auto grid h-16 w-full max-w-[1200px] grid-cols-[1fr_auto] items-center px-5 sm:px-8 md:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="rond flex items-center gap-2.5 justify-self-start text-[21px] font-bold tracking-[-0.03em]" aria-label="Yris, accueil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/yris-mark-transparent.svg" alt="" width={22} height={22} className="h-[22px] w-auto" />
          Yris
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 whitespace-nowrap text-[16px] font-medium md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={current(l.href)}
              className="rounded-full px-3.5 py-2 text-muted transition hover:text-fg aria-[current=page]:bg-fg/[0.06] aria-[current=page]:text-fg lg:px-4"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-0.5 justify-self-end">
          <ThemeButton className={icon} />
          {loggedIn !== null && (
            <Link href={account.href} aria-label={account.label} title={account.label} className={`${icon} hidden md:grid`}>
              <UserRound size={22} strokeWidth={1.8} aria-hidden />
            </Link>
          )}
          <CartButton />
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="menu-mobile"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            className={`${icon} -mr-2 md:hidden`}
          >
            {open ? <X size={24} strokeWidth={1.8} /> : <Menu size={24} strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      {open && (
        <div id="menu-mobile" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)} className="flex h-[calc(100dvh-4rem)] flex-col overflow-y-auto bg-bg px-5 pb-8 pt-4 md:hidden">
          <nav aria-label="Navigation mobile" className="flex flex-col">
            {[...links, ...(AIRSOFT ? [{ href: "/airsoft", label: "Airsoft" }] : []), ...(loggedIn !== null ? [account] : [])].map((l, i) => (
              <Link
                key={l.label}
                href={l.href}
                className="titre animate-[rise_0.5s_cubic-bezier(0.22,1,0.36,1)_both] py-3 text-[34px]"
                style={{ animationDelay: `${i * 35}ms` }}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto pt-10">
            <Link href="/#personnaliser" className={`${mainBtn} w-full`}>
              Commencer à personnaliser
            </Link>
            <p className="mt-5 flex flex-col gap-1 text-center text-muted">
              <a href={phoneHref}>{site.phone}</a>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </p>
          </div>
        </div>
      )}
    </header>
  );
}

// null tant qu'on ne sait pas encore (ou si les comptes ne sont pas activés), puis true/false.
// La connexion et la déconnexion se font côté serveur (cookies posés par une action serveur) :
// le navigateur n'en est pas prévenu, et l'en-tête ne se recharge pas d'une page à l'autre.
// On relit donc la session à chaque changement de page (lecture locale du cookie, sans requête).
function useLoggedIn(pathname: string) {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setLoggedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setLoggedIn(Boolean(data.session));
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return loggedIn;
}
