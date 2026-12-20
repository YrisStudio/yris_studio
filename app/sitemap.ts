import type { MetadataRoute } from "next";
import { persoProducts } from "@/lib/perso";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["","/boutique", "/personnalisation", ...persoProducts.map((p) => `/personnalisation/${p.id}`), "/entreprises", "/airsoft", "/demande", "/signaler"].map((path) => ({ url: `${site.url}${path}` }));
}
