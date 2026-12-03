import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/stripe";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await siteUrl();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/reservation", "/compte", "/desinscription"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
