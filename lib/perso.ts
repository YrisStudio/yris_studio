// Moteur de personnalisation : chaque objet personnalisable est décrit ici, avec ses options
// (textes, couleurs, choix). La page /personnalisation/[id], le panier, le paiement et la fiche
// d'impression du gestionnaire lisent tous cette même description.
// Ajouter un produit = ajouter une entrée dans `persoProducts`. Le serveur revérifie tout au paiement.

import { shortPrice, type Category } from "@/lib/site";

export type PersoValues = Record<string, string>;

export type PersoOption =
  // Texte libre (prénom, date, message…). Seuls les caractères imprimables sont gardés.
  // mine : c'est le prénom que le visiteur a déjà tapé ailleurs sur le site, on le reprend.
  | { kind: "text"; id: string; label: string; max: number; placeholder?: string; optional?: boolean; hint?: string; mine?: boolean }
  // Une couleur de filament parmi `persoColors`.
  | { kind: "color"; id: string; label: string; default: string }
  // Un choix parmi plusieurs (taille, forme…), avec un supplément éventuel.
  | { kind: "choice"; id: string; label: string; choices: { id: string; label: string; hint?: string; extraCents?: number }[] }
  // Un réglage de 0 à 100, déplacé avec un curseur.
  | { kind: "range"; id: string; label: string; default: number; ends: [string, string] }
  // La forme d'une voix : VOICE_N hauteurs, un caractère chacune (0-9a-z). Le son ne quitte jamais l'appareil.
  | { kind: "voice"; id: string; label: string };

export const VOICE_N = 48;
const VOICE_RE = new RegExp(`^[0-9a-z]{${VOICE_N}}$`);

// Gabarits 3D disponibles (formes dans components/three/).
export type PersoModel =
  | "porte-cles" | "plaque" | "patte" | "medaille" | "porte" | "duo" | "urne"
  | "chaine" | "croises" | "pot" | "photophore" | "voix";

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

// Les rayons, chacun avec son objet vedette (le premier de la liste ci-dessous qui porte ce rayon).
export type Rayon = Extract<Category, "Accessoires" | "Evenements" | "Bureau" | "Maison" | "Art">;
export const rayons: { id: Rayon; label: string }[] = [
  { id: "Accessoires", label: "Porte-clés et médailles" },
  { id: "Evenements", label: "Événements" },
  { id: "Bureau", label: "Bureau" },
  { id: "Maison", label: "Maison" },
  { id: "Art", label: "Art" },
];

export type PersoProduct = {
  id: string; // dans l'adresse : /personnalisation/porte-cles
  slug: string; // dans le panier et les commandes (ne jamais changer une fois vendu)
  name: string;
  short: string;
  text: string;
  rayon: Rayon;
  star?: boolean; // objet vedette de son rayon
  priceCents: number; // prix de base, avant suppléments des choix
  options: PersoOption[];
  preview: PersoPreview;
  specs: [string, string][]; // ce que le client doit savoir avant de payer
  without?: string; // ce qu'on voit sur l'image mais qui n'est pas livré, affiché à côté du prix
  warn?: string; // consigne importante, affichée près du bouton
  print?: string; // consigne pour l'atelier, affichée sur la fiche d'impression
};

// Délai d'impression d'un objet personnalisé, en jours ouvrés (annoncé au client, voir lib/dates.ts).
export const PERSO_LEAD_DAYS = 4;

// Objets personnalisés sur devis gratuit : aucun prix affiché, pas de panier, la demande part par /demande.
// Remettre à false pour revenir aux prix ci-dessous et à l'achat en ligne.
export const PERSO_QUOTE: boolean = true;
// Le temps de répondre au devis, en jours ouvrés (« sous 48 heures »).
export const QUOTE_DAYS = 2;

export const PERSO_MAX = 14;
// Caractères présents dans la police 3D (lettres accentuées comprises) : tout le reste est retiré.
export const PERSO_STRIP = /[^ !&'\-.,:/+@#0-9?A-Za-zÀ-ÏÑ-ÖØ-Ýß-ïñ-öø-ýÿŒœŸ]/g;
// Ce qu'on garde pendant la frappe. Les téléphones écrivent ’ et – tout seuls : on les remet en ' et -.
export const typeText = (text: string, max: number) =>
  text.replace(/[’‘‛´`]/g, "'").replace(/[–—]/g, "-").replace(/\s/g, " ").replace(PERSO_STRIP, "").slice(0, max);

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
    id: "chaine",
    slug: "perso-chaine",
    name: "Chaîne prénom",
    short: "Chaîne prénom",
    text: "Un maillon par lettre, et ils bougent vraiment. Pour un sac, des clés ou un cartable.",
    rayon: "Accessoires",
    star: true,
    priceCents: 1400,
    without: "Anneau non fourni",
    options: [
      { kind: "text", id: "texte", label: "Le prénom", max: 12, placeholder: "Ex. Léa", mine: true },
      {
        kind: "choice",
        id: "fin",
        label: "Dernier maillon",
        choices: [
          { id: "coeur", label: "Cœur" },
          { id: "etoile", label: "Étoile" },
          { id: "patte", label: "Patte" },
          { id: "rien", label: "Sans" },
        ],
      },
      { kind: "color", id: "fond", label: "Maillons", default: "Bleu" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "chaine", shape: "fin", text: "texte", base: "fond", letters: "lettres", sample: "Léa" },
    specs: [
      ["Un maillon", "15 × 15 mm, 5 mm d'épaisseur"],
      ["Attache", "Trou de 5 mm pour votre anneau ou votre mousqueton"],
      ["Fabrication", "Imprimée d'un seul tenant, déjà assemblée"],
    ],
    print:
      "Imprimer à plat, d'un seul tenant, sans support. Les articulations ont 0,5 mm de jeu : couches de 0,2 mm, pas de colle ni de bordure entre les maillons. Décoincer chaque maillon à la main à la sortie du plateau. PETG conseillé. Lettres 1,4 mm en relief : changement de filament à 5 mm.",
  },
  {
    id: "prenoms-croises",
    slug: "perso-prenoms-croises",
    name: "Prénoms croisés",
    short: "Prénoms croisés",
    text: "D'un côté on lit un prénom, de l'autre le second. Un seul objet, deux personnes.",
    rayon: "Evenements",
    star: true,
    priceCents: 2900,
    options: [
      { kind: "text", id: "texte", label: "Premier prénom", max: 10, placeholder: "Ex. Emma", mine: true },
      { kind: "text", id: "texte2", label: "Deuxième prénom", max: 10, placeholder: "Ex. Hugo" },
      { kind: "text", id: "date", label: "Une date sur le socle", max: 14, placeholder: "Ex. 14.02.2027", optional: true, hint: "chiffres, lettres et points" },
      {
        kind: "choice",
        id: "taille",
        label: "Hauteur des lettres",
        choices: [
          { id: "s", label: "22 mm", hint: "Pour une étagère ou un bureau" },
          { id: "l", label: "32 mm", hint: "Pour une table de fête", extraCents: 1000 },
        ],
      },
      { kind: "color", id: "lettres", label: "Prénoms", default: "Rouge" },
      { kind: "color", id: "fond", label: "Socle", default: "Blanc" },
    ],
    preview: { model: "croises", text2: "texte2", note: "date", size: "taille", text: "texte", base: "fond", letters: "lettres", sample: "Emma", sample2: "Hugo" },
    specs: [
      ["Écriture", "En capitales, sans accents : c'est ce qui permet de lire les deux"],
      ["Prénoms de longueurs différentes", "Des cœurs complètent le plus court"],
      ["Pose", "Sur un socle stable de 8 mm"],
      ["Au-delà de 35 cm", "Le socle est imprimé en deux parties, assemblées à l'atelier"],
    ],
    print:
      "Imprimer debout sur le socle. Supports arborescents conseillés sous les barres des lettres (T, E, F, P…). Socle 8 mm, lettres du dessus dans la deuxième couleur : changement de filament à 8 mm. Au-delà de 35 cm, le fichier sort en deux moitiés : une queue d'aronde cachée sous le socle les assemble (jeu de 0,15 mm), à coller avant l'envoi.",
  },
  {
    id: "pot",
    slug: "perso-pot",
    name: "Pot à crayons",
    short: "Pot à crayons",
    text: "Vous réglez la torsion et le relief, le prénom s'installe au milieu du motif.",
    rayon: "Bureau",
    star: true,
    priceCents: 2400,
    without: "Crayons non fournis",
    options: [
      { kind: "text", id: "texte", label: "Le prénom", max: 12, placeholder: "Ex. Hugo", mine: true },
      {
        kind: "choice",
        id: "motif",
        label: "Motif",
        choices: [
          { id: "torsade", label: "Torsade" },
          { id: "vagues", label: "Vagues" },
          { id: "facettes", label: "Facettes" },
          { id: "ecailles", label: "Écailles" },
        ],
      },
      { kind: "range", id: "torsion", label: "Torsion", default: 45, ends: ["Droit", "Tourné"] },
      { kind: "range", id: "relief", label: "Relief", default: 60, ends: ["Doux", "Marqué"] },
      { kind: "color", id: "fond", label: "Pot", default: "Vert" },
      { kind: "color", id: "lettres", label: "Prénom", default: "Blanc" },
    ],
    preview: { model: "pot", shape: "motif", text: "texte", base: "fond", letters: "lettres", sample: "Hugo" },
    specs: [
      ["Taille", "100 mm de haut, environ 86 mm de diamètre"],
      ["Contenance", "Une vingtaine de crayons, non fournis"],
      ["Fond", "Plein, 3 mm d'épaisseur"],
    ],
    print: "Imprimer debout, sans support. Parois 2,4 mm, fond 3 mm. Lettres 1,6 mm en relief autour du pot, dans la deuxième couleur.",
  },
  {
    id: "photophore",
    slug: "perso-photophore",
    name: "Photophore secret",
    short: "Photophore secret",
    text: "Tout blanc le jour. Le soir, la lumière fait apparaître le prénom caché dans la paroi.",
    rayon: "Maison",
    star: true,
    priceCents: 2600,
    without: "Bougie LED non fournie",
    options: [
      { kind: "text", id: "texte", label: "Le prénom", max: 10, placeholder: "Ex. Inès", mine: true },
      {
        kind: "choice",
        id: "motif",
        label: "Découpes",
        choices: [
          { id: "etoiles", label: "Étoiles" },
          { id: "coeurs", label: "Cœurs" },
          { id: "flocons", label: "Flocons" },
        ],
      },
      { kind: "color", id: "nuit", label: "Couleur une fois allumé", default: "Orange" },
    ],
    preview: { model: "photophore", shape: "motif", text: "texte", base: "nuit", letters: "nuit", sample: "Inès" },
    specs: [
      ["Taille", "100 mm de haut, 80 mm de diamètre"],
      ["Extérieur", "Blanc, quelle que soit la couleur choisie pour la nuit"],
      ["Lumière", "Bougie LED jusqu'à 45 mm de diamètre, non fournie"],
    ],
    warn: "Bougie LED uniquement. Jamais de vraie flamme à l'intérieur.",
    print:
      "Imprimer debout, sans support. Deux matières : peau extérieure blanche (1 mm) et paroi intérieure (1,2 mm) dans la couleur de nuit. Remplissage 100 %. Le prénom est un creux dans la paroi intérieure : il ne se voit pas une fois éteint.",
  },
  {
    id: "voix",
    slug: "perso-voix",
    name: "Vase de voix",
    short: "Vase de voix",
    text: "Dites quelques mots : leur forme devient un vase. Aucun autre n'aura la même silhouette.",
    rayon: "Art",
    star: true,
    priceCents: 3500,
    without: "Fleurs non fournies",
    options: [
      { kind: "voice", id: "voix", label: "La voix" },
      { kind: "text", id: "texte", label: "Écrit sur le pied", max: 14, placeholder: "Ex. Bonne nuit", optional: true },
      {
        kind: "choice",
        id: "style",
        label: "Style",
        choices: [
          { id: "torsade", label: "Torsadé" },
          { id: "lisse", label: "Lisse" },
          { id: "facettes", label: "Facettes" },
        ],
      },
      {
        kind: "choice",
        id: "taille",
        label: "Hauteur",
        choices: [
          { id: "s", label: "15 cm", hint: "Pour une étagère" },
          { id: "l", label: "21 cm", hint: "Pour un meuble", extraCents: 1400 },
        ],
      },
      { kind: "color", id: "fond", label: "Vase", default: "Violet" },
      { kind: "color", id: "lettres", label: "Texte du pied", default: "Blanc" },
    ],
    preview: { model: "voix", shape: "style", size: "taille", text: "texte", base: "fond", letters: "lettres", sample: "" },
    specs: [
      ["Votre enregistrement", "Il reste sur votre appareil : seule la forme nous est envoyée"],
      ["Durée", "Jusqu'à 6 secondes, silences coupés"],
      ["Diamètre", "Environ 10 cm au plus large"],
      ["Fleurs", "Séchées ou artificielles, non fournies : le vase n'est pas garanti étanche"],
    ],
    print: "Imprimer debout, sans support (pentes limitées à 50°). Parois 2,2 mm, fond 3 mm. Texte du pied 0,9 mm en relief, dans la deuxième couleur.",
  },
  {
    id: "patte-chien",
    slug: "perso-patte-chien",
    name: "Patte de chien",
    short: "Patte de chien",
    text: "Une patte de chien en relief avec le prénom de votre compagnon dessous.",
    rayon: "Accessoires",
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
    specs: [
      ["Porte-clés", "Environ 6 cm de haut, trou pour l'anneau"],
      ["Décoration", "Environ 9 cm de haut, à poser ou à coller"],
    ],
    print: "Fond 3 mm, patte 2 mm et lettres 2,4 mm en relief. Changement de filament à 3 mm. Porte-clés : même pièce à 55 % en largeur et hauteur, épaisseurs inchangées.",
  },
  {
    id: "patte-chat",
    slug: "perso-patte-chat",
    name: "Patte de chat",
    short: "Patte de chat",
    text: "Une patte de chat en relief avec le prénom de votre compagnon dessous.",
    rayon: "Accessoires",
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
    specs: [
      ["Porte-clés", "Environ 6 cm de haut, trou pour l'anneau"],
      ["Décoration", "Environ 9 cm de haut, à poser ou à coller"],
    ],
    print: "Fond 3 mm, patte 2 mm et lettres 2,4 mm en relief. Changement de filament à 3 mm. Porte-clés : même pièce à 55 % en largeur et hauteur, épaisseurs inchangées.",
  },
  {
    id: "medaille",
    slug: "perso-medaille",
    name: "Médaille de collier",
    short: "Médaille",
    text: "Le prénom de votre animal devant, votre numéro au dos.",
    rayon: "Accessoires",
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
    specs: [
      ["Épaisseur", "3 mm, lettres en relief"],
      ["Attache", "Trou de 4,6 mm pour l'anneau du collier"],
    ],
    print: "PETG, 3 mm, prénom 1,4 mm en relief. Numéro gravé au dos sur 0,4 mm. Trou de 4,6 mm pour l'anneau.",
  },
  {
    id: "urne-animal",
    slug: "perso-urne-animal",
    name: "Urne pour animal",
    short: "Urne",
    text: "Une urne sobre pour garder les cendres de votre compagnon, avec son prénom, ses dates et sa patte.",
    rayon: "Maison",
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
    specs: [
      ["Contenance", "0,2 L, 0,55 L ou 1,1 L selon la taille"],
      ["Couvercle", "Séparé, il se pose dans le corps"],
      ["À l'intérieur", "Les cendres restent dans leur sachet"],
    ],
    print: "Corps creux, parois 3 mm, couvercle séparé. Extérieur du corps (diamètre × hauteur) : petite 68 × 80 mm, moyenne 92 × 105 mm, grande 116 × 125 mm, soit environ 0,2 L, 0,55 L et 1,1 L. Les cendres restent dans leur sachet. Couvercle : supports sous le rebord, sur 6 mm de haut.",
  },
  {
    id: "porte-cles",
    slug: "perso-porte-cles",
    name: "Porte-clés prénom",
    short: "Porte-clés",
    text: "Plaquette avec trou pour l'anneau, lettres en relief.",
    rayon: "Accessoires",
    priceCents: 600,
    options: [
      { kind: "text", id: "texte", label: "Le prénom", max: PERSO_MAX, placeholder: "Ex. Léa", mine: true },
      { kind: "color", id: "fond", label: "Fond", default: "Noir" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "porte-cles", text: "texte", base: "fond", letters: "lettres", sample: "Léa" },
    specs: [
      ["Épaisseur", "3 mm, lettres en relief"],
      ["Attache", "Trou de 5 mm pour votre anneau"],
    ],
    print: "Plaquette 3 mm, lettres 2,4 mm en relief, police du fichier 14 mm. Changement de filament au début des lettres.",
  },
  {
    id: "plaque",
    slug: "perso-plaque",
    name: "Plaque prénom",
    short: "Plaque de bureau",
    text: "Lettres debout sur un socle, pour un bureau ou une étagère.",
    rayon: "Bureau",
    priceCents: 1200,
    options: [
      { kind: "text", id: "texte", label: "Le prénom", max: PERSO_MAX, placeholder: "Ex. Léa", mine: true },
      { kind: "color", id: "fond", label: "Socle", default: "Noir" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "plaque", text: "texte", base: "fond", letters: "lettres", sample: "Léa" },
    specs: [
      ["Socle", "18 mm de profondeur"],
      ["Lettres", "Debout, 5 mm d'épaisseur"],
    ],
    print: "Socle 4 mm, lettres de 5 mm d'épaisseur debout, police du fichier 14 mm.",
  },
  {
    id: "plaque-porte",
    slug: "perso-plaque-porte",
    name: "Plaque de porte",
    short: "Plaque de porte",
    text: "Nuage, cœur ou étoile avec un prénom, pour une porte de chambre.",
    rayon: "Maison",
    priceCents: 1500,
    options: [
      { kind: "text", id: "texte", label: "Le prénom", max: 12, placeholder: "Ex. Jules", mine: true },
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
    specs: [
      ["Largeur", "Environ 15 cm"],
      ["Pose", "Dos plat, à fixer avec de l'adhésif double face"],
    ],
    print: "Fond 4 mm, lettres 2,4 mm en relief. Dos plat, à fixer avec de l'adhésif double face.",
  },
  {
    id: "coeur-duo",
    slug: "perso-coeur-duo",
    name: "Cœur à deux prénoms",
    short: "Cœur à deux",
    text: "Un cœur debout sur son socle, avec vos deux prénoms et une date.",
    rayon: "Evenements",
    priceCents: 1900,
    options: [
      { kind: "text", id: "texte", label: "Premier prénom", max: 12, placeholder: "Ex. Emma", mine: true },
      { kind: "text", id: "texte2", label: "Deuxième prénom", max: 12, placeholder: "Ex. Hugo" },
      { kind: "text", id: "date", label: "Une date", max: 10, placeholder: "Ex. 14.02.2027", optional: true, hint: "chiffres et points" },
      { kind: "color", id: "fond", label: "Cœur", default: "Rouge" },
      { kind: "color", id: "lettres", label: "Lettres", default: "Blanc" },
    ],
    preview: { model: "duo", text2: "texte2", note: "date", text: "texte", base: "fond", letters: "lettres", sample: "Emma", sample2: "Hugo" },
    specs: [
      ["Taille", "11 cm de large, 10 cm de haut"],
      ["Pose", "Debout dans son socle"],
    ],
    print: "Cœur 110 mm, 6 mm d'épaisseur, socle 84 × 30 × 6 mm. Lettres 2 mm en relief. Imprimer le cœur à plat puis l'emboîter dans le socle.",
  },
];

// Vignette sur fond transparent, prise sur l'aperçu 3D (public/perso/[id].webp).
export const persoImage = (p: PersoProduct) => `/perso/${p.id}.webp`;

export const persoBySlug = (slug: string) => persoProducts.find((p) => p.slug === slug);
export const persoById = (id: string) => persoProducts.find((p) => p.id === id);

export const cleanText = (text: unknown, max: number) => typeText(String(text ?? ""), 200).replace(/\s+/g, " ").trim().slice(0, max);

export function defaultValues(p: PersoProduct): PersoValues {
  const v: PersoValues = {};
  for (const o of p.options) v[o.id] = o.kind === "color" ? o.default : o.kind === "choice" ? o.choices[0].id : o.kind === "range" ? String(o.default) : "";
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
    } else if (o.kind === "range") {
      const n = Number(src[o.id]);
      if (!Number.isInteger(n) || n < 0 || n > 100) return null;
      v[o.id] = String(n);
    } else if (o.kind === "voice") {
      const w = String(src[o.id] ?? "");
      if (!VOICE_RE.test(w)) return null;
      v[o.id] = w;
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

// Prix en vitrine : « dès » quand une option peut le faire monter. Sur devis : pas de montant.
export const fromPrice = (p: PersoProduct) =>
  PERSO_QUOTE ? "Devis gratuit" : (p.options.some((o) => o.kind === "choice" && o.choices.some((c) => c.extraCents)) ? "dès " : "") + shortPrice(p.priceCents);

// Chaque option lisible : « Fond : Noir », « Votre prénom : Léa »… (fiche d'impression, emails).
export function persoLines(p: PersoProduct, v: PersoValues) {
  return p.options
    .filter((o) => v[o.id])
    .map((o) => ({
      id: o.id,
      kind: o.kind,
      label: o.kind === "text" ? o.label.replace(/^(Votre|Son|Ses|Le) /, "").replace(/^./, (c) => c.toUpperCase()) : o.label,
      value:
        o.kind === "choice"
          ? (o.choices.find((c) => c.id === v[o.id])?.label ?? v[o.id])
          : o.kind === "range"
            ? `${v[o.id]} %`
            : o.kind === "voice"
              ? "enregistrée"
              : v[o.id],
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

// Lien qui rouvre l'objet avec ses réglages (partage, « Modifier » du panier). Après le # : jamais envoyé au serveur.
export const persoHref = (p: PersoProduct, v?: PersoValues) => `/personnalisation/${p.id}${v ? `#${new URLSearchParams(v)}` : ""}`;
// Demande de devis pour cet objet : le formulaire relit les réglages après le #.
export const persoQuoteHref = (p: PersoProduct, v: PersoValues) => `/demande?type=sur-mesure&objet=${p.id}#${new URLSearchParams(v)}`;
export function valuesFromHash(p: PersoProduct, hash: string): PersoValues {
  const q = new URLSearchParams(hash.replace(/^#/, "")), v: PersoValues = {};
  for (const o of p.options) {
    const raw = q.get(o.id);
    if (raw === null) continue;
    // Une valeur inconnue (lien abîmé) est ignorée : l'objet garde son réglage de départ.
    if (o.kind === "text") v[o.id] = cleanText(raw, o.max);
    else if (o.kind === "color" ? persoColors.some((c) => c.name === raw) : o.kind === "choice" ? o.choices.some((c) => c.id === raw) : o.kind === "range" ? /^\d{1,2}$|^100$/.test(raw) : VOICE_RE.test(raw)) v[o.id] = raw;
  }
  return v;
}

// Clé stable pour reconnaître deux articles identiques dans le panier.
export const valuesKey = (v: PersoValues | undefined) =>
  v ? JSON.stringify(Object.keys(v).sort().map((k) => [k, v[k]])) : "";
