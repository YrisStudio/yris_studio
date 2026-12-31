// Tout le contenu éditorial du site est centralisé ici.

export const site = {
  name: "Yris",
  tagline: "Impression 3D à la demande",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.yris-studio.com",
  description:
    "Yris imprime en 3D les pièces dont vous avez besoin : pièces auto, objets du quotidien, prototypes. Commandez, demandez un devis ou proposez votre projet.",
  email: "contact@yris-studio.com",
  phone: "+33 7 75 69 77 57",
};

// Lien « appeler » : tel:+33775697757.
export const phoneHref = `tel:${site.phone.replace(/\s/g, "")}`;

export const nav = [
  { href: "/personnalisation", label: "Personnaliser" },
  { href: "/boutique", label: "Boutique" },
  { href: "/demande", label: "Sur mesure" },
  { href: "/entreprises", label: "Entreprises" },
];

// Demande d'un professionnel : lien vers /demande avec le formulaire en mode entreprise.
export const proQuoteHref = (type: "projet" | "sur-mesure" = "projet") => `/demande?type=${type}&client=entreprise`;

// Espace Entreprises : ce qu'on fait pour les pros.
export const proServices = [
  { id: "prototype", title: "Prototypage", text: "Testez une forme, un assemblage ou une ergonomie avant de lancer l'outillage. Plusieurs versions en quelques jours." },
  { id: "serie", title: "Petites séries", text: "De 10 à quelques centaines de pièces identiques, sans moule ni minimum de commande coûteux." },
  { id: "rechange", title: "Pièces de rechange", text: "La pièce d'une machine qui n'est plus fabriquée, recréée d'après l'originale, cassée ou non." },
  { id: "outillage", title: "Gabarits et outillage", text: "Gabarits de perçage, supports, butées, guides : les petits outils qui font gagner du temps à l'atelier." },
  { id: "logo", title: "Objets à votre image", text: "Porte-clés, présentoirs, cadeaux clients ou goodies à votre logo et à vos couleurs." },
  { id: "signaletique", title: "Présentoirs et signalétique", text: "Lettres en relief, plaques, supports de vitrine et PLV pour votre boutique ou vos salons." },
] as const;

export const proAdvantages = [
  { title: "Devis sous 48 h", text: "Prix et délai clairs, gratuitement, sur fichier, photo ou cahier des charges." },
  { title: "Facture à votre société", text: "Raison sociale et SIRET sur vos devis et vos factures." },
  { title: "Prix dégressifs", text: "Plus la série est grande, plus le prix unitaire baisse. Remise pour les commandes régulières." },
  { title: "Fichiers confidentiels", text: "Vos plans ne servent qu'à votre commande. Accord de confidentialité signé sur demande." },
  { title: "Commandes récurrentes", text: "Un réassort tous les mois ou tous les trimestres ? On le planifie pour vous." },
  { title: "Un seul interlocuteur", text: "La même personne suit votre projet du devis à la livraison." },
];

export const proSteps = [
  { title: "Votre besoin", text: "Fichier 3D, plan, photo ou simple description, avec les quantités souhaitées." },
  { title: "Le devis", text: "Prix unitaire selon la quantité, délai et conseils sur la matière, sous 48 heures." },
  { title: "Un échantillon", text: "Pour une série, on valide d'abord une première pièce avec vous." },
  { title: "La production", text: "Impression, contrôle de chaque pièce, puis livraison ou retrait avec la facture." },
];

export const proFaq = [
  {
    q: "Quelles quantités pouvez-vous produire ?",
    a: "De la pièce unique à quelques centaines d'exemplaires. Au-delà, on vous dit franchement si l'impression 3D reste la bonne solution pour votre projet.",
  },
  {
    q: "Comment obtenir une facture au nom de mon entreprise ?",
    a: "Indiquez la raison sociale et, si besoin, le SIRET dans votre demande ou au moment de commander. Ils figurent sur le devis et sur la facture.",
  },
  {
    q: "Mes fichiers restent-ils confidentiels ?",
    a: "Oui. Ils ne servent qu'à votre commande et ne sont jamais réutilisés ni partagés. On peut signer votre accord de confidentialité avant de recevoir les fichiers.",
  },
  {
    q: "Comment se passe le paiement ?",
    a: "Une fois le devis validé, vous recevez un lien de paiement sécurisé. Pour les commandes régulières, on convient ensemble des modalités.",
  },
  {
    q: "Pouvez-vous reproduire une pièce sans plan ?",
    a: "Souvent, oui : envoyez des photos avec les mesures, ou l'original. On la redessine, on vous montre le modèle, puis on l'imprime.",
  },
];

// Les trois façons de travailler avec nous. L'id sert aussi de paramètre ?type= sur /demande.
export const requestTypes = [
  {
    id: "commande",
    label: "Commander",
    title: "Commander un article",
    text: "Choisissez une pièce dans la boutique, on l'imprime pour vous.",
  },
  {
    id: "sur-mesure",
    label: "Sur mesure",
    title: "Demander une pièce",
    text: "Envoyez un fichier 3D, une photo ou une description : on vous fait un devis.",
  },
  {
    id: "projet",
    label: "Proposer",
    title: "Proposer un projet",
    text: "Une idée, un prototype, une petite série ? Parlons-en.",
  },
] as const;

export type RequestType = (typeof requestTypes)[number]["id"];

// Les fonctions Vercel refusent les requêtes de plus de 4,5 Mo.
export const MAX_FILES_BYTES = 4 * 1024 * 1024;
// Envoi direct au stockage (sans passer par Vercel) : 50 Mo par fichier, 10 fichiers.
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_FILES_COUNT = 10;

// Société d'un client pro, telle qu'elle apparaît sur le devis et la facture
// (« Atelier Martin · SIRET 123 456 789 00012 · TVA FR12345678901 »).
export function companyLine(company: string, siret = "", vat = "") {
  const parts = [company.trim(), siret.trim() && `SIRET ${siret.trim()}`, vat.trim() && `TVA ${vat.trim().toUpperCase()}`];
  return parts.filter(Boolean).join(" · ").slice(0, 200);
}

export type CompanyInfo = { company: string; siret: string; vat: string };

// Société enregistrée dans le compte du client (Paramètres → Entreprise), dans ses métadonnées.
export function companyFromMeta(meta: Record<string, unknown> | undefined): CompanyInfo | null {
  const company = String(meta?.company ?? "");
  if (!company) return null;
  return { company, siret: String(meta?.siret ?? ""), vat: String(meta?.vat ?? "") };
}

// Champs société du formulaire : raison sociale, SIRET (14 chiffres) et TVA intracommunautaire.
export function readCompany(get: (k: string) => string) {
  const company = get("company").slice(0, 120);
  const siret = get("siret").replace(/\s/g, "");
  const vat = get("vat").replace(/\s/g, "").toUpperCase();
  const errors: Partial<Record<"company" | "siret" | "vat", string>> = {};
  if (company.length < 2) errors.company = "Indiquez le nom de votre entreprise.";
  if (siret && !/^\d{14}$/.test(siret)) errors.siret = "Le SIRET compte 14 chiffres.";
  if (vat && !/^[A-Z]{2}[0-9A-Z]{2,13}$/.test(vat)) errors.vat = "Numéro de TVA attendu : FR suivi de 11 caractères.";
  return { company, siret, vat, errors, line: companyLine(company, siret, vat) };
}

// Rayons de la boutique et leurs sous-rayons (menu déroulant « Boutique » et filtres).
// L'id est la valeur stockée en base (products.category) ; le slug sert dans l'adresse (?categorie=…&sous=…).
export const shopCategories = [
  {
    id: "Accessoires",
    label: "Accessoires",
    text: "Porte-clés, supports, petits objets du quotidien.",
    subs: [
      { slug: "porte-cles", label: "Porte-clés" },
      { slug: "supports-telephone", label: "Supports téléphone" },
      { slug: "cables", label: "Rangement câbles" },
      { slug: "gaming", label: "Gaming" },
    ],
  },
  {
    id: "Evenements",
    label: "Événements",
    text: "Décorations et cadeaux pour vos grands jours.",
    subs: [
      { slug: "mariage", label: "Mariage" },
      { slug: "anniversaire", label: "Anniversaire" },
      { slug: "naissance", label: "Naissance & baptême" },
      { slug: "fetes", label: "Fêtes (Noël, Halloween…)" },
    ],
  },
  {
    id: "Bureau",
    label: "Bureau",
    text: "Pots à crayons, prénoms encadrés, organisateurs.",
    subs: [
      { slug: "pots-a-crayons", label: "Pots à crayons" },
      { slug: "prenoms", label: "Prénoms encadrés" },
      { slug: "organisateurs", label: "Organisateurs" },
      { slug: "supports", label: "Supports (casque, écran…)" },
      { slug: "cartes", label: "Cartes à message" },
    ],
  },
  {
    id: "Maison",
    label: "Maison",
    text: "Déco, rangement, cuisine et salle de bain.",
    subs: [
      { slug: "decoration", label: "Décoration" },
      { slug: "rangement", label: "Rangement" },
      { slug: "cuisine", label: "Cuisine" },
      { slug: "salle-de-bain", label: "Salle de bain" },
    ],
  },
  {
    id: "Art",
    label: "Art",
    text: "Bustes, sculptures et pièces décoratives.",
    subs: [
      { slug: "sculptures", label: "Bustes & sculptures" },
    ],
  },
  {
    id: "Airsoft",
    label: "Airsoft",
    text: "Holsters, porte-chargeurs et équipement de terrain.",
    subs: [
      { slug: "holsters", label: "Holsters" },
      { slug: "porte-chargeurs", label: "Porte-chargeurs" },
      { slug: "equipement", label: "Équipement" },
      { slug: "equipe", label: "Sur mesure équipe" },
    ],
  },
  {
    id: "Auto",
    label: "Auto",
    text: "Accessoires et petites pièces pour votre voiture.",
    subs: [
      { slug: "accessoires-auto", label: "Accessoires auto" },
      { slug: "clips", label: "Clips & caches" },
    ],
  },
  {
    id: "Pratique",
    label: "Pièces de rechange",
    text: "La pièce cassée ou introuvable, refaite.",
    subs: [
      { slug: "electromenager", label: "Électroménager" },
      { slug: "mobilier", label: "Mobilier" },
      { slug: "autre", label: "Autre" },
    ],
  },
] as const;

// L'univers airsoft (page /airsoft, ses articles, ses liens) est caché depuis le 30/12/2026, sur le site et dans le
// gestionnaire. Rien n'est supprimé : mettre true le fait revenir partout.
export const AIRSOFT: boolean = false;

export type Category = (typeof shopCategories)[number]["id"];

export const categories: Category[] = shopCategories.map((c) => c.id);
export const categoryLabel = (c: Category) => shopCategories.find((x) => x.id === c)?.label ?? c;

// Article de la boutique (table products, géré dans Gestionnaire → Produits ; voir lib/products.ts).
export type Product = {
  id: string;
  slug: string;
  name: string;
  category: Category;
  // Sous-rayon (slug de shopCategories[].subs), vide si aucun.
  subcategory: string;
  // Prix fixe en centimes, ou null si la pièce est sur devis.
  priceCents: number | null;
  material: string;
  // Phrase courte (cartes) ; la description longue est sur la page de l'article.
  text: string;
  description: string;
  // Adresses publiques des photos, la première sert de couverture.
  photos: string[];
  // Photos rendues pour chaque couleur (scripts/rendus), clé = nom de la couleur ("" sans couleur).
  photosByColor: Record<string, string[]>;
  colors: string[];
  leadDays: number;
  active: boolean;
  featured: boolean;
  position: number;
  stockQty: number;
  collections: string[];
};

export const faq = [
  {
    q: "L'objet reçu sera-t-il comme l'aperçu ?",
    a: "Oui pour la forme, le texte et la taille : l'aperçu 3D est le modèle qu'on imprime. De près, on voit de fines lignes de couches, c'est la signature de l'impression 3D. Les teintes peuvent varier un peu selon votre écran.",
  },
  {
    q: "Quand vais-je le recevoir ?",
    a: "Chaque objet est imprimé après votre commande. Pour un objet à votre nom, le délai est écrit sur le devis ; pour un article de la boutique, la date estimée est affichée à côté du bouton d'achat. Vous recevez un numéro de suivi quand le colis part. Vous pouvez aussi venir le chercher gratuitement.",
  },
  {
    q: "Et si je me suis trompé de prénom ?",
    a: "Répondez vite à l'email de confirmation : tant que l'impression n'est pas lancée, on corrige sans frais. Un objet fait à votre nom ne peut pas être repris, mais s'il arrive avec un défaut, on le réimprime ou on vous rembourse.",
  },
  {
    q: "Combien coûte un objet à mon nom ?",
    a: "Vous le réglez sur le site, vous nous l'envoyez, et vous recevez votre prix par email sous 48 heures. Le devis est gratuit et sans engagement.",
  },
  {
    q: "Comment se passe le paiement ?",
    a: "Par carte bancaire, Apple Pay ou Google Pay, sur la page sécurisée de Stripe. On ne voit jamais votre numéro de carte. Pour un objet à votre nom ou une pièce sur mesure, on vous envoie le lien de paiement une fois le devis accepté.",
  },
  {
    q: "Je peux vous envoyer mon propre fichier ?",
    a: "Oui : STL, 3MF, OBJ ou STEP. Sans fichier, une photo avec des mesures suffit souvent. Le devis est gratuit et sans engagement, sous 48 heures.",
  },
];

// Livraison forfaitaire des commandes de la boutique (retrait en main propre gratuit).
export const SHOP_SHIPPING_CENTS = 690;

export function formatPrice(cents: number | null) {
  if (cents === null) return "Sur devis";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}

// Prix d'une vitrine ou d'un bouton : « 14 € », « 9,50 € ». Le panier et les factures gardent toujours les centimes.
export const shortPrice = (cents: number | null) => formatPrice(cents).replace(/,00(?=\s*€)/, "");

// Statuts d'une commande, dans l'ordre du suivi. « annulée » est à part.
export const orderStatuses = ["reçue", "devis envoyé", "en impression", "terminée", "annulée"] as const;
export type OrderStatus = (typeof orderStatuses)[number];

// « 29 déc. », avec l'année quand ce n'est pas celle en cours.
const TZ = "Europe/Paris";
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: TZ });
const yearFmt = new Intl.DateTimeFormat("fr-FR", { year: "numeric", timeZone: TZ });
export function shortDay(iso: string) {
  const d = new Date(iso), year = yearFmt.format(d);
  return dayFmt.format(d) + (year === yearFmt.format(new Date()) ? "" : ` ${year}`);
}

// Référence courte d'une commande, à communiquer au client (#A1B2C3D4).
export const orderRef = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;

export const reportCategories = [
  { id: "commande", label: "Une commande" },
  { id: "site", label: "Le site" },
  { id: "compte", label: "Mon compte" },
  { id: "autre", label: "Autre chose" },
] as const;

// Matériaux au choix sur la fiche d'un produit.
export const filamentMaterials = ["PLA", "PETG", "ABS", "ASA", "TPU", "Autre"] as const;
