"use client";

import { useSyncExternalStore } from "react";

// Espace choisi par le visiteur (Particuliers ou Entreprises), gardé dans le navigateur.
// Il adapte l'en-tête (liens, bouton de devis) sur les pages communes : boutique, demande, panier.

export type Espace = "particulier" | "entreprise";

const KEY = "yris-espace";
const listeners = new Set<() => void>();

function read(): Espace {
  try {
    return localStorage.getItem(KEY) === "entreprise" ? "entreprise" : "particulier";
  } catch {
    return "particulier";
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const useEspace = () => useSyncExternalStore(subscribe, read, () => "particulier" as Espace);

export function setEspace(e: Espace) {
  try {
    if (read() === e) return;
    localStorage.setItem(KEY, e);
  } catch {
    return;
  }
  listeners.forEach((l) => l());
}
