// Moteur de personnalisation : chaque objet personnalisable est décrit ici, avec ses options
// (textes, couleurs, choix). La page /personnalisation/[id], le panier, le paiement et la fiche
// d'impression du gestionnaire lisent tous cette même description.
// Ajouter un produit = ajouter une entrée dans `persoProducts`. Le serveur revérifie tout au paiement.

export type PersoValues = Record<string, string>;

export type PersoOption =
  // Texte libre (prénom, date, message…). Seuls les caractères imprimables sont gardés.
  | { kind: "text"; id: string; label: string; max: number; placeholder?: string; optional?: boolean; hint?: string }
  // Une couleur de filament parmi `persoColors`.
  | { kind: "color"; id: string; label: string; default: string }
  // Un choix parmi plusieurs (taille, forme, police…), avec un supplément éventuel.
  | { kind: "choice"; id: string; label: string; choices: { id: string; label: string; hint?: string; extraCents?: number }[] };

// Aperçu 3D en direct : quel gabarit, et quelles options il lit.
export type PersoPreview = { model: "porte-cles" | "plaque"; text: string; base: string; letters: string };

export type Occasion = "cadeaux" | "naissance" | "fetes" | "animaux" | "entreprises" | "geek";

export const occasions: { id: Occasion; label: string }[] = [
  { id: "cadeaux", label: "Cadeaux" },
  { id: "naissance", label: "Naissance et enfants" },
  { id: "fetes", label: "Mariage et fêtes" },
  { id: "animaux", label: "Animaux" },
  { id: "entreprises", label: "Entreprises" },
  { id: "geek", label: "Airsoft et geek" },
];

export type PersoProduct = {
  id: string; // dans l'adresse : /personnalisation/porte-cles
  slug: string; // dans le panier et les commandes (ne jamais changer une fois vendu)
  name: string;
  short: string;
  text: string;
  occasion: Occasion;
  priceCents: number; // prix de base, avant suppléments des choix
  options: PersoOption[];
  preview: PersoPreview | null;
  print?: string; // consigne pour l'atelier, affichée sur la fiche d'impression
};

export const PERSO_MAX = 14;
// Caractères présents dans la police 3D (lettres accentuées comprises) : tout le reste est retiré.
export const PERSO_STRIP = /[^ !&'\-.0-9?A-Za-zÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸàâäçéèêëîïôöùûüÿæœÆŒñÑ]/g;

export const persoColors = [
  { name: "Noir", hex: "#1c1c1c" },
  { name: "Blanc", hex: "#f2f2ee" },
  { name: "Gris", hex: "#8a8a86" },
  { name: "Rouge", hex: "#d62828" },
  { name: "Orange", hex: "#f77f00" },
  { name: "Jaune", hex: "#f4c430" },
  { name: "Vert", hex: "#22a04b" },
  { name: "Bleu", hex: "#2563eb" },
  { name: "Violet", hex: "#7c3aed" },
  { name: "Rose", hex: "#ec4899" },
];
export const colorHex = (name: string) => persoColors.find((c) => c.name === name)?.hex ?? "#8a8a86";

export const persoProducts: PersoProduct[] = [
  {
    id: "porte-cles",
    slug: "perso-porte-cles",
    name: "Porte-clés prénom",
    short: "Porte-clés",
    text: "Plaquette avec trou pour l'anneau, lettres en relief.",
    occasion: "cadeaux",
    priceCents: 600,
    options: [
      { kind: "text", id: "texte", label: "Votre prénom", max: PERSO_MAX, placeholder: "Ex. Léa" },
      { kind: "color", id: "fond", label: "Fond", default: "Noir" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "porte-cles", text: "texte", base: "fond", letters: "lettres" },
    print: "Plaquette 3 mm, lettres 2,4 mm en relief, police Geist Bold 14 mm. Changement de filament au début des lettres.",
  },
  {
    id: "plaque",
    slug: "perso-plaque",
    name: "Plaque prénom",
    short: "Plaque de bureau",
    text: "Lettres debout sur un socle, pour un bureau ou une étagère.",
    occasion: "cadeaux",
    priceCents: 1200,
    options: [
      { kind: "text", id: "texte", label: "Votre prénom", max: PERSO_MAX, placeholder: "Ex. Léa" },
      { kind: "color", id: "fond", label: "Socle", default: "Noir" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "plaque", text: "texte", base: "fond", letters: "lettres" },
    print: "Socle 4 mm, lettres de 5 mm d'épaisseur debout, police Geist Bold 14 mm.",
  },
];

export const persoBySlug = (slug: string) => persoProducts.find((p) => p.slug === slug);
export const persoById = (id: string) => persoProducts.find((p) => p.id === id);

export const cleanText = (text: unknown, max: number) =>
  String(text ?? "").replace(PERSO_STRIP, "").replace(/\s+/g, " ").trim().slice(0, max);

export function defaultValues(p: PersoProduct): PersoValues {
  const v: PersoValues = {};
  for (const o of p.options) v[o.id] = o.kind === "color" ? o.default : o.kind === "choice" ? o.choices[0].id : "";
  return v;
}

// Valeurs propres et complètes, ou null si un champ obligatoire manque ou une valeur est inconnue.
export function checkValues(p: PersoProduct, raw: unknown): PersoValues | null {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const v: PersoValues = {};
  for (const o of p.options) {
    if (o.kind === "text") {
      const t = cleanText(src[o.id], o.max);
      if (!t && !o.optional) return null;
      if (t) v[o.id] = t;
    } else if (o.kind === "color") {
      const c = String(src[o.id] ?? "");
      if (!persoColors.some((x) => x.name === c)) return null;
      v[o.id] = c;
    } else {
      const c = String(src[o.id] ?? "");
      if (!o.choices.some((x) => x.id === c)) return null;
      v[o.id] = c;
    }
  }
  return v;
}

export function persoPrice(p: PersoProduct, v: PersoValues) {
  let cents = p.priceCents;
  for (const o of p.options) if (o.kind === "choice") cents += o.choices.find((c) => c.id === v[o.id])?.extraCents ?? 0;
  return cents;
}

// Chaque option lisible : « Fond : Noir », « Votre prénom : Léa »… (fiche d'impression, emails).
export function persoLines(p: PersoProduct, v: PersoValues) {
  return p.options
    .filter((o) => v[o.id])
    .map((o) => ({
      id: o.id,
      kind: o.kind,
      label: o.kind === "text" ? o.label.replace(/^Votre /, "").replace(/^./, (c) => c.toUpperCase()) : o.label,
      value: o.kind === "choice" ? (o.choices.find((c) => c.id === v[o.id])?.label ?? v[o.id]) : v[o.id],
    }));
}

// Texte principal (le premier champ texte rempli), pour le nom de l'article : Porte-clés prénom « Léa ».
export function persoMainText(p: PersoProduct, v: PersoValues) {
  const o = p.options.find((x) => x.kind === "text" && v[x.id]);
  return o ? v[o.id] : "";
}

// Résumé sur une ligne : « Léa » · fond noir, lettres blanc.
export function persoSummary(p: PersoProduct, v: PersoValues) {
  const texts = p.options.filter((o) => o.kind === "text" && v[o.id]).map((o) => `« ${v[o.id]} »`);
  const rest = persoLines(p, v)
    .filter((l) => l.kind !== "text")
    .map((l) => `${l.label.toLowerCase()} ${l.value.toLowerCase()}`);
  return [texts.join(" "), rest.join(", ")].filter(Boolean).join(" · ");
}

// Clé stable pour reconnaître deux articles identiques dans le panier.
export const valuesKey = (v: PersoValues | undefined) =>
  v ? JSON.stringify(Object.keys(v).sort().map((k) => [k, v[k]])) : "";
