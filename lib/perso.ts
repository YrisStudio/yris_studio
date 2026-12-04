// Personnalisation au prénom (page /personnalisation) : modèles à prix fixe, vendus par le panier.
// Ce ne sont pas des articles de la base : le prix se change ici. Le serveur revérifie tout au paiement.

export type PersoModel = "porte-cles" | "plaque";

export const PERSO_MAX = 14;
// Caractères présents dans la police 3D (lettres accentuées comprises) : tout le reste est retiré.
export const PERSO_STRIP = /[^ !&'\-.0-9?A-Za-zÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸàâäçéèêëîïôöùûüÿæœÆŒñÑ]/g;

export const persoModels: { id: PersoModel; slug: string; name: string; short: string; text: string; priceCents: number }[] = [
  {
    id: "porte-cles",
    slug: "perso-porte-cles",
    name: "Porte-clés prénom",
    short: "Porte-clés",
    text: "Plaquette avec trou pour l'anneau, lettres en relief.",
    priceCents: 600,
  },
  {
    id: "plaque",
    slug: "perso-plaque",
    name: "Plaque prénom",
    short: "Plaque de bureau",
    text: "Lettres debout sur un socle, pour un bureau ou une étagère.",
    priceCents: 1200,
  },
];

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

export const persoBySlug = (slug: string) => persoModels.find((m) => m.slug === slug);
export const cleanPerso = (text: unknown) => String(text ?? "").replace(PERSO_STRIP, "").replace(/\s+/g, " ").trim().slice(0, PERSO_MAX);

// Dans le panier, la couleur d'un modèle personnalisé s'écrit « Fond / Lettres ».
export const persoColor = (base: string, letters: string) => `${base} / ${letters}`;

// Couleur valide (« Noir / Blanc »), sinon null.
export function parsePersoColor(color: string) {
  const [base, letters] = color.split(" / ");
  const ok = (c?: string) => persoColors.some((p) => p.name === c);
  return ok(base) && ok(letters) ? { base, letters } : null;
}

export function persoDetail(slug: string, text: string, color: string) {
  const c = parsePersoColor(color);
  const part = slug === "perso-plaque" ? "socle" : "fond";
  return `« ${text} »${c ? ` · ${part} ${c.base.toLowerCase()}, lettres ${c.letters.toLowerCase()}` : ""}`;
}
