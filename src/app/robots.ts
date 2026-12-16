import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/seo/site-url";

/**
 * robots.txt per 02 §5: private paths are disallowed per locale (never a
 * leading `*`, which would also block public slugs sharing the segment),
 * `/admin` and `/api/` are disallowed with `/api/og/` allowed back so
 * social-card crawlers can fetch generated images.
 */
const PRIVATE_SEGMENTS = [
  "checkout",
  "cart",
  "account",
  "search",
  "studio/wall",
  "hanging-map",
  "track",
] as const;

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/api/og/"],
        disallow: [
          "/admin",
          "/api/",
          ...routing.locales.flatMap((locale) =>
            PRIVATE_SEGMENTS.map((segment) => `/${locale}/${segment}`),
          ),
          // Filtered, sorted and paged shop URLs are endless combinations of
          // one page (already noindex + canonical to the plain listing), so
          // crawlers skip them and fetch only the plain /shop.
          ...routing.locales.map((locale) => `/${locale}/shop?`),
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
