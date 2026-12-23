"use client";

import { useSyncExternalStore } from "react";

// Espace choisi par le visiteur (Particuliers ou Entreprises), gardé dans le navigateur.
// Il adapte l'en-tête (liens, bouton de devis) sur les pages communes : boutique, demande, panier.

export type Espace = "particulier" | "entreprise";

const KEY = "yris-espace";
const listeners = new Set<() => void>();
let cache: Espace | null = null;

function read(): Espace {
  if (cache) return cache;
  try {
    cache = localStorage.getItem(KEY) === "entreprise" ? "entreprise" : "particulier";
  } catch {
    cache = "particulier";
  }
  return cache;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const useEspace = () => useSyncExternalStore(subscribe, read, () => "particulier" as Espace);

export function setEspace(e: Espace) {
  if (read() === e) return;
  cache = e;
  try {
    localStorage.setItem(KEY, e);
  } catch {
    // Navigation privée stricte : le choix vit le temps de la page.
  }
  listeners.forEach((l) => l());
}
