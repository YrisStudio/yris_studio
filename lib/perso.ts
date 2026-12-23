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

// Gabarits 3D disponibles (formes dans app/(site)/personnalisation/models.ts).
export type PersoModel = "porte-cles" | "plaque" | "patte" | "medaille" | "porte" | "duo" | "urne";

// Aperçu 3D en direct : quel gabarit, et quelles options il lit (identifiants d'options).
export type PersoPreview = {
  model: PersoModel;
  text: string;
  base: string;
  letters: string;
  text2?: string; // deuxième prénom
  note?: string; // petite ligne : date, téléphone
  shape?: string; // option qui choisit la forme…
  fixedShape?: string; // …ou forme imposée par le produit
  size?: string;
  sample: string; // prénom montré tant que le champ est vide
  sample2?: string;
};

export type Occasion = "cadeaux" | "naissance" | "fetes" | "animaux" | "entreprises" | "geek";

export const occasions: { id: Occasion; label: string }[] = [
  { id: "animaux", label: "Animaux" },
  { id: "cadeaux", label: "Cadeaux" },
  { id: "naissance", label: "Naissance et enfants" },
  { id: "fetes", label: "Mariage et fêtes" },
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
    id: "patte-chien",
    slug: "perso-patte-chien",
    name: "Patte de chien",
    short: "Patte de chien",
    text: "Une patte de chien en relief avec le prénom de votre compagnon dessous.",
    occasion: "animaux",
    priceCents: 800,
    options: [
      { kind: "text", id: "texte", label: "Son prénom", max: 12, placeholder: "Ex. Rex" },
      {
        kind: "choice",
        id: "format",
        label: "Format",
        choices: [
          { id: "porte-cles", label: "Porte-clés", hint: "Environ 6 cm de haut, avec trou" },
          { id: "deco", label: "Décoration", hint: "Environ 9 cm de haut, à poser ou à coller", extraCents: 400 },
        ],
      },
      { kind: "color", id: "fond", label: "Fond", default: "Bleu" },
      { kind: "color", id: "lettres", label: "Patte et prénom", default: "Blanc" },
    ],
    preview: { model: "patte", fixedShape: "chien", size: "format", text: "texte", base: "fond", letters: "lettres", sample: "Rex" },
    print: "Fond 3 mm, patte 2 mm et lettres 2,4 mm en relief. Changement de filament à 3 mm. Porte-clés : même pièce à 55 % en largeur et hauteur, épaisseurs inchangées.",
  },
  {
    id: "patte-chat",
    slug: "perso-patte-chat",
    name: "Patte de chat",
    short: "Patte de chat",
    text: "Une patte de chat en relief avec le prénom de votre compagnon dessous.",
    occasion: "animaux",
    priceCents: 800,
    options: [
      { kind: "text", id: "texte", label: "Son prénom", max: 12, placeholder: "Ex. Mimi" },
      {
        kind: "choice",
        id: "format",
        label: "Format",
        choices: [
          { id: "porte-cles", label: "Porte-clés", hint: "Environ 6 cm de haut, avec trou" },
          { id: "deco", label: "Décoration", hint: "Environ 9 cm de haut, à poser ou à coller", extraCents: 400 },
        ],
      },
      { kind: "color", id: "fond", label: "Fond", default: "Violet" },
      { kind: "color", id: "lettres", label: "Patte et prénom", default: "Blanc" },
    ],
    preview: { model: "patte", fixedShape: "chat", size: "format", text: "texte", base: "fond", letters: "lettres", sample: "Mimi" },
    print: "Fond 3 mm, patte 2 mm et lettres 2,4 mm en relief. Changement de filament à 3 mm. Porte-clés : même pièce à 55 % en largeur et hauteur, épaisseurs inchangées.",
  },
  {
    id: "medaille",
    slug: "perso-medaille",
    name: "Médaille de collier",
    short: "Médaille",
    text: "Le prénom de votre animal devant, votre numéro au dos.",
    occasion: "animaux",
    priceCents: 700,
    options: [
      { kind: "text", id: "texte", label: "Son prénom", max: 10, placeholder: "Ex. Oslo" },
      { kind: "text", id: "tel", label: "Votre numéro, au dos", max: 14, placeholder: "Ex. 06 00 00 00 00", optional: true, hint: "chiffres et espaces" },
      {
        kind: "choice",
        id: "forme",
        label: "Forme",
        choices: [
          { id: "os", label: "Os" },
          { id: "rond", label: "Ronde" },
          { id: "coeur", label: "Cœur" },
        ],
      },
      { kind: "color", id: "fond", label: "Fond", default: "Rouge" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "medaille", shape: "forme", note: "tel", text: "texte", base: "fond", letters: "lettres", sample: "Oslo" },
    print: "PETG, 3 mm, prénom 1,4 mm en relief. Numéro gravé au dos sur 0,4 mm. Trou de 4,6 mm pour l'anneau.",
  },
  {
    id: "urne-animal",
    slug: "perso-urne-animal",
    name: "Urne pour animal",
    short: "Urne",
    text: "Une urne sobre pour garder les cendres de votre compagnon, avec son prénom, ses dates et sa patte.",
    occasion: "animaux",
    priceCents: 3900,
    options: [
      { kind: "text", id: "texte", label: "Son prénom", max: 12, placeholder: "Ex. Oscar" },
      { kind: "text", id: "dates", label: "Ses dates ou un petit mot", max: 18, placeholder: "Ex. 2012 - 2026", optional: true },
      {
        kind: "choice",
        id: "motif",
        label: "Motif",
        choices: [
          { id: "chien", label: "Patte de chien" },
          { id: "chat", label: "Patte de chat" },
          { id: "coeur", label: "Cœur" },
        ],
      },
      {
        kind: "choice",
        id: "taille",
        label: "Taille",
        choices: [
          { id: "s", label: "Petite", hint: "Jusqu'à 5 kg environ : chat, petit chien" },
          { id: "m", label: "Moyenne", hint: "Jusqu'à 15 kg environ", extraCents: 1500 },
          { id: "l", label: "Grande", hint: "Jusqu'à 30 kg environ", extraCents: 3000 },
        ],
      },
      { kind: "color", id: "fond", label: "Urne", default: "Blanc" },
      { kind: "color", id: "lettres", label: "Motif et texte", default: "Noir" },
    ],
    preview: { model: "urne", shape: "motif", size: "taille", note: "dates", text: "texte", base: "fond", letters: "lettres", sample: "Oscar" },
    print: "Corps creux, parois 3 mm, couvercle séparé. Extérieur du corps (diamètre × hauteur) : petite 68 × 80 mm, moyenne 92 × 105 mm, grande 116 × 125 mm, soit environ 0,2 L, 0,55 L et 1,1 L. Les cendres restent dans leur sachet.",
  },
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
    preview: { model: "porte-cles", text: "texte", base: "fond", letters: "lettres", sample: "Léa" },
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
    preview: { model: "plaque", text: "texte", base: "fond", letters: "lettres", sample: "Léa" },
    print: "Socle 4 mm, lettres de 5 mm d'épaisseur debout, police Geist Bold 14 mm.",
  },
  {
    id: "plaque-porte",
    slug: "perso-plaque-porte",
    name: "Plaque de porte",
    short: "Plaque de porte",
    text: "Nuage, cœur ou étoile avec un prénom, pour une porte de chambre.",
    occasion: "cadeaux",
    priceCents: 1500,
    options: [
      { kind: "text", id: "texte", label: "Le prénom", max: 12, placeholder: "Ex. Jules" },
      {
        kind: "choice",
        id: "forme",
        label: "Forme",
        choices: [
          { id: "nuage", label: "Nuage" },
          { id: "coeur", label: "Cœur" },
          { id: "etoile", label: "Étoile" },
        ],
      },
      { kind: "color", id: "fond", label: "Fond", default: "Blanc" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Bleu" },
    ],
    preview: { model: "porte", shape: "forme", text: "texte", base: "fond", letters: "lettres", sample: "Jules" },
    print: "Fond 4 mm, lettres 2,4 mm en relief. Dos plat, à fixer avec de l'adhésif double face.",
  },
  {
    id: "coeur-duo",
    slug: "perso-coeur-duo",
    name: "Cœur à deux prénoms",
    short: "Cœur à deux",
    text: "Un cœur debout sur son socle, avec vos deux prénoms et une date.",
    occasion: "cadeaux",
    priceCents: 1900,
    options: [
      { kind: "text", id: "texte", label: "Premier prénom", max: 12, placeholder: "Ex. Emma" },
      { kind: "text", id: "texte2", label: "Deuxième prénom", max: 12, placeholder: "Ex. Hugo" },
      { kind: "text", id: "date", label: "Une date", max: 10, placeholder: "Ex. 14.02.2027", optional: true, hint: "chiffres et points" },
      { kind: "color", id: "fond", label: "Cœur", default: "Rouge" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "duo", text2: "texte2", note: "date", text: "texte", base: "fond", letters: "lettres", sample: "Emma", sample2: "Hugo" },
    print: "Cœur 110 mm, 6 mm d'épaisseur, socle 84 × 30 × 6 mm. Lettres 2 mm en relief. Imprimer le cœur à plat puis l'emboîter dans le socle.",
  },
];

// Vignette sur fond transparent, prise sur l'aperçu 3D (public/perso/[id].webp).
export const persoImage = (p: PersoProduct) => `/perso/${p.id}.webp`;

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
      label: o.kind === "text" ? o.label.replace(/^(Votre|Son|Ses|Le) /, "").replace(/^./, (c) => c.toUpperCase()) : o.label,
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
