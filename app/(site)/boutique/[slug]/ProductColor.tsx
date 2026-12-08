"use client";

import { createContext, useContext, useState } from "react";

// Couleur choisie sur la fiche : partagée entre l'aperçu 3D (qui se recolore en direct) et le bouton d'achat.
type Ctx = { color: string; setColor: (c: string) => void; options: string[]; hasColors: boolean };

const ColorContext = createContext<Ctx | null>(null);

export function ProductColorProvider({ colors, children }: { colors: string[]; children: React.ReactNode }) {
  const options = colors.length ? colors : ["Au choix"];
  const [color, setColor] = useState(options[0]);
  return <ColorContext.Provider value={{ color, setColor, options, hasColors: colors.length > 0 }}>{children}</ColorContext.Provider>;
}

export function useProductColor() {
  const ctx = useContext(ColorContext);
  if (!ctx) throw new Error("useProductColor : ProductColorProvider manquant");
  return ctx;
}
