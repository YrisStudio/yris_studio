import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import rendus from "@/lib/rendus-photos.json";
import { AIRSOFT, type Category, type Product } from "@/lib/site";

// Articles de la boutique, lus dans la table products (gérée dans Gestionnaire → Produits).

export const PHOTO_BUCKET = "produits";
export const photoUrl = (path: string) =>
  path.startsWith("http") || path.startsWith("/") ? path : `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;

export type ProductRow = {
  id: string;
  slug: string;
  name: string;
  category: Category;
  subcategory: string;
  price_cents: number | null;
  material: string;
  summary: string;
  description: string;
  photos: string[];
  colors: string[];
  lead_days: number;
  active: boolean;
  featured: boolean;
  position: number;
  stock_qty: number;
  collections: string[];
};

export const productColumns = "id, slug, name, category, subcategory, price_cents, material, summary, description, photos, colors, lead_days, active, featured, position, stock_qty, collections";

// Photos rendues avec Blender (scripts/rendus/tout.mjs) : en tête, dans la première couleur. Elles
// remplacent les anciens rendus automatiques (/rendus/<slug>-1.webp) ; les vraies photos ajoutées
// dans le gestionnaire restent à la suite.
const OLD_RENDER = /\/rendus\/[^/]+-\d+\.webp$/;
function photosOf(r: ProductRow) {
  const byColor: Record<string, string[]> = (rendus as Record<string, Record<string, string[]>>)[r.slug] ?? {};
  const uploaded = (r.photos ?? []).map(photoUrl);
  const first = byColor[r.colors?.[0] ?? ""] ?? Object.values(byColor)[0] ?? [];
  return {
    photos: first.length ? [...first, ...uploaded.filter((u) => !OLD_RENDER.test(u))] : uploaded,
    photosByColor: byColor,
  };
}

// Article à montrer, sur le site comme dans le gestionnaire (voir AIRSOFT dans lib/site.ts).
export const isShown = (p: Pick<Product, "category">) => AIRSOFT || p.category !== "Airsoft";

export const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  category: r.category,
  subcategory: r.subcategory ?? "",
  priceCents: r.price_cents,
  material: r.material,
  text: r.summary,
  description: r.description,
  ...photosOf(r),
  colors: r.colors ?? [],
  leadDays: r.lead_days,
  active: r.active,
  featured: r.featured,
  position: r.position,
  stockQty: r.stock_qty ?? 0,
  collections: r.collections ?? [],
});

// Articles en vente, dans l'ordre choisi. Mis en cache le temps d'une requête.
// Lecture sans cookies : l'accueil et la boutique restent des pages préparées à l'avance.
export const getProducts = cache(async (): Promise<Product[]> => {
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("products").select(productColumns).eq("active", true).order("position").order("name");
  if (error) console.error("Produits :", error.message);
  return ((data ?? []) as ProductRow[]).filter(isShown).map(toProduct);
});

export async function getProduct(slug: string): Promise<Product | null> {
  return (await getProducts()).find((p) => p.slug === slug) ?? null;
}

export type Collection = { slug: string; name: string; description: string | null; position: number };

// Collections de la boutique (« Idées cadeaux », « Spécial voiture »…).
export const getCollections = cache(async (): Promise<Collection[]> => {
  const supabase = createPublicClient();
  if (!supabase) return [];
  const { data } = await supabase.from("collections").select("slug, name, description, position").order("position").order("name");
  return (data ?? []) as Collection[];
});
