import type { MetadataRoute } from "next";
import { persoProducts } from "@/lib/perso";
import { getProducts } from "@/lib/products";
import { AIRSOFT, site } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    "",
    "/personnalisation",
    ...persoProducts.map((p) => `/personnalisation/${p.id}`),
    "/boutique",
    ...(await getProducts()).map((p) => `/boutique/${p.slug}`),
    "/demande",
    "/entreprises",
    ...(AIRSOFT ? ["/airsoft"] : []),
    "/signaler",
  ].map((path) => ({ url: `${site.url}${path}` }));
}
