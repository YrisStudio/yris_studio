"use client";

import { useSyncExternalStore } from "react";
import { PERSO_QUOTE, persoBySlug, valuesKey, type PersoValues } from "@/lib/perso";

// Panier gardé dans le navigateur (localStorage). Il ne contient que des références :
// les prix sont toujours relus dans la base au moment de payer.

// opts : les choix d'un objet personnalisé (voir lib/perso.ts), par exemple { texte: "Léa", fond: "Noir" }.
// view : ce qu'on montre dans le panier (nom, prix du moment, photo de l'objet). Affichage seulement.
export type CartPreview = { name: string; cents: number; img?: string };
export type CartItem = { slug: string; color: string; qty: number; opts?: PersoValues; view?: CartPreview };

function preview(v: unknown): { view?: CartPreview } {
  const o = v as CartPreview | undefined;
  if (typeof o?.name !== "string" || typeof o.cents !== "number") return {};
  // Une photo prise par le site, ou un fichier du site : rien d'autre.
  const img = typeof o.img === "string" && /^(data:image\/(webp|png);base64,|\/|https:\/\/)/.test(o.img) ? o.img : undefined;
  return { view: { name: o.name.slice(0, 120), cents: o.cents, ...(img ? { img } : {}) } };
}

// Ancien format des personnalisations (prénom + « Fond / Lettres ») : converti vers opts.
function migrate(i: { slug: string; color: string; perso?: unknown; opts?: unknown }) {
  if (i.opts && typeof i.opts === "object") return { color: "", opts: i.opts as PersoValues };
  if (typeof i.perso === "string" && i.perso && persoBySlug(i.slug)) {
    const [fond, lettres] = i.color.split(" / ");
    return { color: "", opts: { texte: i.perso, fond, lettres } };
  }
  return { color: i.color };
}

const KEY = "yris-cart";
const EVENT = "yris-cart";
export const MAX_QTY = 20;

let cache: CartItem[] | null = null;
const EMPTY: CartItem[] = [];

function read(): CartItem[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw)
      ? raw
          .filter((i) => typeof i?.slug === "string" && typeof i?.color === "string" && Number.isInteger(i?.qty))
          // Sur devis, un objet personnalisé ne s'achète plus au panier (paniers gardés d'avant compris),
          // et un objet retiré du catalogue s'en va.
          .filter((i) => !i.slug.startsWith("perso-") || (!PERSO_QUOTE && persoBySlug(i.slug)))
          .map((i) => ({ slug: i.slug, qty: Math.min(Math.max(i.qty, 1), MAX_QTY), ...migrate(i), ...preview(i.view) }))
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: CartItem[]) {
  cache = items;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Mémoire du navigateur pleine : on garde les articles, sans leurs photos.
    try {
      localStorage.setItem(KEY, JSON.stringify(items.map((i) => (i.view?.img?.startsWith("data:") ? { ...i, view: { ...i.view, img: undefined } } : i))));
    } catch {
      // Navigation privée stricte : le panier vit le temps de la page.
    }
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.qty, 0);

const same = (a: CartItem, slug: string, color: string, opts?: PersoValues) =>
  a.slug === slug && a.color === color && valuesKey(a.opts) === valuesKey(opts);

export function addToCart(slug: string, color: string, qty = 1, opts?: PersoValues, view?: CartPreview) {
  const items = read();
  const found = items.find((i) => same(i, slug, color, opts));
  write(
    found
      ? items.map((i) => (i === found ? { ...i, qty: Math.min(i.qty + qty, MAX_QTY), ...(view ? { view } : {}) } : i))
      : [...items, { slug, color, qty: Math.min(qty, MAX_QTY), ...(opts ? { opts } : {}), ...(view ? { view } : {}) }],
  );
}

// La photo de l'objet arrive juste après l'ajout : on la range avec l'article.
export function setCartImage(slug: string, opts: PersoValues, img: string) {
  write(read().map((i) => (i.view && same(i, slug, "", opts) ? { ...i, view: { ...i.view, img } } : i)));
}

/* Panneau du panier, à droite de l'écran : ouvert après un ajout ou en touchant l'icône. */
const drawerListeners = new Set<() => void>();
let drawer = false;
export function setCartOpen(open: boolean) {
  if (drawer === open) return;
  drawer = open;
  drawerListeners.forEach((l) => l());
}
const watchDrawer = (cb: () => void) => {
  drawerListeners.add(cb);
  return () => void drawerListeners.delete(cb);
};
export const useCartOpen = () => useSyncExternalStore(watchDrawer, () => drawer, () => false);

export function setQty(slug: string, color: string, qty: number, opts?: PersoValues) {
  write(
    qty <= 0
      ? read().filter((i) => !same(i, slug, color, opts))
      : read().map((i) => (same(i, slug, color, opts) ? { ...i, qty: Math.min(qty, MAX_QTY) } : i)),
  );
}

export const clearCart = () => write([]);

// Page panier : le nom, le prix et la photo gardés avec chaque article sont remis à jour,
// et un article retiré de la vente s'en va.
export function refreshCart(catalog: { slug: string; name: string; priceCents: number; photo: string | null }[]) {
  const shop = catalog.filter((c) => !persoBySlug(c.slug));
  if (!shop.length) return; // catalogue injoignable : on ne touche à rien
  const items = read();
  const next = items.flatMap((i) => {
    if (persoBySlug(i.slug)) return [i];
    const p = shop.find((c) => c.slug === i.slug);
    if (!p) return [];
    if (i.view?.name === p.name && i.view.cents === p.priceCents) return [i];
    return [{ ...i, view: { name: p.name, cents: p.priceCents, img: i.view?.img ?? p.photo ?? undefined } }];
  });
  if (next.length !== items.length || next.some((i, k) => i !== items[k])) write(next);
}
