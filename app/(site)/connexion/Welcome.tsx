"use client";

import ObjectView from "@/components/three/ObjectView";
import { defaultValues, persoById } from "@/lib/perso";

const product = persoById("prenoms-croises")!;
const values = { ...defaultValues(product), texte: "REBONJOUR", texte2: "BIENVENUE", lettres: "Vert" };

// Un seul objet, deux mots : « Rebonjour » quand on se connecte, « Bienvenue » quand on crée son compte.
export default function Welcome({ side, className = "" }: { side: 0 | 1; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-tile bg-panel ${className}`}>
      <ObjectView product={product} values={values} side={side} label={side ? "« Bienvenue », imprimé en 3D" : "« Rebonjour », imprimé en 3D"} margin={0.94} className="size-full" />
    </div>
  );
}
