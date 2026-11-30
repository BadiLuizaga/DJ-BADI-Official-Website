import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

/** Sitio de una sola página. Sin dominio definitivo no se publican URLs inventadas. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl) return [];
  return [
    {
      url: siteUrl,
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
