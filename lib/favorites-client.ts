"use client";

import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

// Favoris du client connecté, lus depuis le navigateur. Les pages de la boutique restent ainsi
// identiques pour tout le monde (servies tout de suite), et les cœurs se remplissent ensuite.
// Une seule lecture par chargement de page, partagée par toutes les cartes.

let slugs: Set<string> | null = null; // null : pas encore lu (ou visiteur non connecté)
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= (async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { data: auth } = await supabase.auth.getSession();
    const userId = auth.session?.user.id;
    if (!userId) return;
    const { data } = await supabase.from("favorites").select("product_slug").eq("user_id", userId);
    slugs = new Set((data ?? []).map((f) => f.product_slug as string));
    emit();
  })().catch(() => {});
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

export function useFavoriteSlugs() {
  return useSyncExternalStore(subscribe, () => slugs, () => null);
}

export function setFavoriteLocal(slug: string, favorite: boolean) {
  const next = new Set(slugs ?? []);
  if (favorite) next.add(slug);
  else next.delete(slug);
  slugs = next;
  emit();
}
