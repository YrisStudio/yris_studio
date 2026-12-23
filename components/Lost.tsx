"use client";

import { useEffect, useState } from "react";
import ObjectView from "@/components/three/ObjectView";
import { defaultValues, persoById } from "@/lib/perso";

const product = persoById("prenoms-croises")!;
const values = { ...defaultValues(product), texte: "404", texte2: "BOF" };

// Page introuvable : « 404 » d'un côté, « BOF » de l'autre.
export default function Lost() {
  const [side, setSide] = useState<0 | 1>(0);
  useEffect(() => {
    const t = setInterval(() => setSide((s) => (s ? 0 : 1)), 3200);
    return () => clearInterval(t);
  }, []);
  return <ObjectView product={product} values={values} label="« 404 » imprimé en 3D ; de l'autre côté, on lit « BOF »" side={side} className="h-[320px] w-full sm:h-[440px]" />;
}
