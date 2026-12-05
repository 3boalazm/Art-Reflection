import type { MetadataRoute } from "next";

import { routing, type AppLocale } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/seo/site-url";

/**
 * `/sitemap.xml` as an index of per-locale sitemaps (02 §5, CNT-08), via
 * Next's `generateSitemaps` — numeric ids (0 = en, 1 = ar) are the shape
 * Next's own docs use. Only the home page exists today, so each locale
 * sitemap lists just it; artwork, collection, artist and facet entries
 * join here as the catalog lands — canonical, indexable 200 URLs only,
 * never placeholders.
 *
 * Next 16 passes `id` as a Promise (`handler({ id: targetIdPromise })` in
 * its metadata-route loader), so it must be awaited — using it directly
 * yields `{}` and silently falls back to the default locale for every
 * sitemap. Verified against a dev server: `/sitemap/1.xml` must list the
 * Arabic home URL, not the English one.
 */
export function generateSitemaps(): Array<{ id: number }> {
  return routing.locales.map((_, index) => ({ id: index }));
}

export default async function sitemap({
  id,
}: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const index = Number.parseInt(await id, 10);
  const locale: AppLocale = routing.locales[index] ?? routing.defaultLocale;
  const siteUrl = getSiteUrl();

  return [
    {
      url: `${siteUrl}/${locale}`,
      lastModified: new Date(),
      alternates: {
        languages: {
          en: `${siteUrl}/en`,
          ar: `${siteUrl}/ar`,
          "x-default": `${siteUrl}/${routing.defaultLocale}`,
        },
      },
    },
  ];
}
