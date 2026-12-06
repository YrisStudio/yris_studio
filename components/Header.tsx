"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, UserRound, X } from "lucide-react";
import { cartCount, useCart } from "@/lib/cart";
import { setEspace, useEspace, type Espace } from "@/lib/espace";
import { createClient } from "@/lib/supabase/client";
import { ShopMenu, ShopMenuMobile } from "@/components/ShopMenu";
import { espaces, nav, proNav, proQuoteHref } from "@/lib/site";

// Icône panier avec le nombre d'articles (rien tant que le panier est vide).
function CartLink({ className = "" }: { className?: string }) {
  const count = cartCount(useCart());
  if (!count) return null;
  return (
    <Link href="/panier" aria-label={`Panier, ${count} article${count > 1 ? "s" : ""}`} className={`relative p-2 text-fg/80 transition-colors hover:text-white ${className}`}>
      <ShoppingBag size={18} aria-hidden />
      <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 font-mono text-[10.5px] font-semibold leading-[18px] text-on-accent">
        {count}
      </span>
    </Link>
  );
}

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const loggedIn = useLoggedIn(pathname);
  // Espace affiché : imposé par l'accueil de chaque espace, sinon le dernier choisi.
  const stored = useEspace();
  const espace: Espace = pathname.startsWith("/entreprises") ? "entreprise" : pathname.startsWith("/particuliers") ? "particulier" : stored;
  // Page d'accueil = choix de l'espace : l'en-tête se fait discret (logo, panier, compte).
  const chooser = pathname === "/";
  const pro = espace === "entreprise";
  const links = pro ? proNav : nav;
  const quote = pro ? { href: proQuoteHref(), label: "Devis entreprise" } : { href: "/demande", label: "Demander un devis" };
  const account = loggedIn
    ? { href: "/compte", label: "Mon compte" }
    : { href: `/connexion?next=${encodeURIComponent(pathname)}`, label: "Connexion" };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/75 backdrop-blur-xl">
      {/* Choix de l'espace, comme sur les grandes boutiques : Particuliers ou Entreprises. */}
      {!chooser && (
      <div className="border-b border-line bg-panel/60">
        <div className="mx-auto flex h-9 w-full max-w-[1120px] items-center justify-between px-5 text-[12.5px] sm:px-6">
          <nav aria-label="Espace" className="-ml-2 flex h-full items-center">
            {espaces.map((e) => (
              <Link
                key={e.id}
                href={e.href}
                onClick={() => setEspace(e.id)}
                aria-current={espace === e.id ? "true" : undefined}
                className="relative flex h-full items-center px-2 text-muted transition-colors hover:text-fg aria-[current=true]:font-medium aria-[current=true]:text-fg aria-[current=true]:after:absolute aria-[current=true]:after:inset-x-2 aria-[current=true]:after:bottom-0 aria-[current=true]:after:h-0.5 aria-[current=true]:after:rounded-full aria-[current=true]:after:bg-accent"
              >
                {e.label}
              </Link>
            ))}
          </nav>
          <p className="hidden text-muted sm:block">
            {pro ? "Devis sous 48 h · Facture à votre société" : "Devis gratuit sous 48 h · Paiement sécurisé"}
          </p>
        </div>
      </div>
      )}
      {/* Trois colonnes (1fr · auto · 1fr) : les liens sont centrés sur la page, quelle que soit la largeur du logo ou des boutons. */}
      <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-5 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
        <Link href={chooser ? "/" : pro ? "/entreprises" : "/particuliers"} className="flex items-center gap-2.5 justify-self-start font-mono text-sm font-medium tracking-[0.3em]" aria-label="Yris, accueil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/yris-mark-transparent.svg" alt="" width={18} height={18} className="h-[18px] w-auto" />
          YRIS
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-5 whitespace-nowrap text-sm text-fg/80 md:flex lg:gap-8">
          {(chooser ? [] : links).map((item) =>
            item.href === "/boutique" ? (
              <ShopMenu key={item.href} active={pathname.startsWith("/boutique")} />
            ) : (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className="transition-colors hover:text-white aria-[current=page]:text-white"
            >
              {item.label}
            </Link>
            ),
          )}
        </nav>

        <div className="hidden items-center gap-2 justify-self-end md:flex">
          <CartLink />
          {loggedIn !== null && (
            <Link
              href={account.href}
              aria-label={account.label}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm text-fg/80 transition-colors hover:text-white lg:px-3"
            >
              <UserRound size={16} aria-hidden />
              {/* Écran moyen : l'icône seule, pour que tout tienne sur une ligne. */}
              <span className="hidden lg:inline">{account.label}</span>
            </Link>
          )}
          {/* Aura daisyUI : une lueur verte tourne autour du bouton (couleur donnée par .nav-aura). */}
          {!chooser && (
          <div className="aura nav-aura">
            <Link
              href={quote.href}
              className="block whitespace-nowrap rounded-lg bg-panel-2 px-4 py-2 text-sm text-fg transition-colors hover:bg-[#222220]"
            >
              {quote.label}
            </Link>
          </div>
          )}
        </div>

        <div className="flex items-center md:hidden">
          <CartLink />
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          className="-mr-2 p-2 md:hidden"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        </div>
      </div>

      {open && (
        <nav id="menu-mobile" aria-label="Navigation mobile" className={`${chooser ? "h-[calc(100dvh-4rem)]" : "h-[calc(100dvh-6.25rem)]"} overflow-y-auto bg-bg px-6 pb-10 pt-6 md:hidden`}>
          {[...(chooser ? espaces : [...links, quote]), ...(loggedIn !== null ? [account] : [])].map((item) =>
            item.href === "/boutique" ? (
              <ShopMenuMobile key={item.href} onNavigate={() => setOpen(false)} />
            ) : (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block border-b border-line py-4 text-2xl font-medium tracking-tight"
            >
              {item.label}
            </Link>
            ),
          )}
        </nav>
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
