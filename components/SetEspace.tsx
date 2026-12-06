"use client";

import { useEffect } from "react";
import { setEspace, type Espace } from "@/lib/espace";

// Posé sur l'accueil de chaque espace : retient l'espace choisi pour les pages communes.
export default function SetEspace({ espace }: { espace: Espace }) {
  useEffect(() => setEspace(espace), [espace]);
  return null;
}
