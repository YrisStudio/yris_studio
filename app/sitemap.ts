import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["","/boutique", "/personnalisation", "/entreprises", "/airsoft", "/demande", "/signaler"].map((path) => ({ url: `${site.url}${path}` }));
}
