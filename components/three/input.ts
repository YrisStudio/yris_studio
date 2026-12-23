// Passe des choix du client aux données des gabarits 3D. Sans three.js : utilisable partout.
import { colorHex, type PersoProduct, type PersoValues } from "@/lib/perso";
import type { Look } from "./items";
import type { ModelInput } from "./models";

export function modelInput({ preview: p }: PersoProduct, v: PersoValues, sample = true): ModelInput {
  return {
    model: p.model,
    text: v[p.text] || (sample ? p.sample : ""),
    text2: p.text2 ? v[p.text2] || (sample ? (p.sample2 ?? "") : "") : "",
    note: p.note ? (v[p.note] ?? "") : "",
    shape: p.fixedShape ?? (p.shape ? (v[p.shape] ?? "") : ""),
    size: p.size ? (v[p.size] ?? "") : "",
    values: v,
  };
}

// « Yris » dans le texte : le filament devient irisé.
export function modelLook({ preview: p }: PersoProduct, v: PersoValues): Look {
  return { base: colorHex(v[p.base]), letters: colorHex(v[p.letters]), iris: /^yris$/i.test(v[p.text] ?? "") };
}
