import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/stripe";

const PAGES = ["", "/prestations", "/galerie", "/reserver", "/regles", "/cgv", "/mentions-legales", "/confidentialite"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await siteUrl();
  return PAGES.map((p) => ({
    url: `${base}${p || "/"}`,
    alternates: { languages: { fr: `${base}${p || "/"}`, en: `${base}/en${p}` } },
    priority: p === "" ? 1 : 0.7,
  }));
}
