"use client";

import { useSyncExternalStore } from "react";
import { typeText } from "@/lib/perso";

// Le prénom tapé par le visiteur, gardé dans son navigateur : une fois écrit en haut de l'accueil,
// il apparaît sur tous les objets du site. Il n'est jamais envoyé au serveur tant qu'on ne commande pas.

export const PRENOM_MAX = 12;
const KEY = "yris-prenom";
const listeners = new Set<() => void>();
let cache: string | null = null;

function read() {
  if (cache !== null) return cache;
  try {
    cache = typeText(localStorage.getItem(KEY) ?? "", PRENOM_MAX);
  } catch {
    cache = "";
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

export const usePrenom = () => useSyncExternalStore(subscribe, read, () => "");

export function setPrenom(v: string) {
  const next = typeText(v, PRENOM_MAX);
  if (next === read()) return;
  cache = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Navigation privée stricte : le prénom vit le temps de la page.
  }
  listeners.forEach((l) => l());
}
