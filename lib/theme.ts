"use client";

import { useSyncExternalStore } from "react";

// Jour ou nuit, au choix du visiteur, gardé dans son navigateur. Le réglage est écrit sur <html data-theme> et les
// couleurs suivent en CSS (app/globals.css). app/layout.tsx le relit avant le premier affichage : pas d'éclair blanc.

export type Theme = "jour" | "nuit";

const KEY = "yris-theme"; // aussi dans app/layout.tsx
const listeners = new Set<() => void>();

const read = (): Theme => (document.documentElement.dataset.theme === "nuit" ? "nuit" : "jour");

function write(t: Theme) {
  if (t === "nuit") document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  // Choix fait dans un autre onglet.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    write(e.newValue === "nuit" ? "nuit" : "jour");
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export const useTheme = () => useSyncExternalStore(subscribe, read, () => "jour" as Theme);

let turn = 0;

// Passe du jour à la nuit, ou l'inverse : le nouveau décor s'ouvre en rond depuis le bouton.
export function switchTheme(button: HTMLElement) {
  const root = document.documentElement, next: Theme = read() === "nuit" ? "jour" : "nuit";
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Navigation privée stricte : le choix vit le temps de la page.
  }
  const apply = () => {
    write(next);
    listeners.forEach((l) => l());
  };
  // Le temps du passage, les boutons et les tuiles changent de couleur sans leur fondu habituel.
  root.dataset.bascule = "";
  const id = ++turn;
  const done = () => {
    if (id === turn) delete root.dataset.bascule; // sinon, un autre clic a pris la suite
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply();
    requestAnimationFrame(() => requestAnimationFrame(done));
    return;
  }
  const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  root.style.setProperty("--bx", `${x}px`);
  root.style.setProperty("--by", `${y}px`);
  root.style.setProperty("--br", `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  const passage = document.startViewTransition(apply);
  passage.ready.catch(() => {}); // interrompu par un autre clic : rien à signaler
  passage.finished.then(done, done);
}
