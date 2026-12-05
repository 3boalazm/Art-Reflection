import { routing } from "@/i18n/routing";
import { buildSitemapIndex } from "@/lib/seo/sitemap-xml";
import { getSiteUrl } from "@/lib/seo/site-url";

/**
 * `/sitemap.xml` as an index of per-locale sitemaps (02 §5, CNT-08).
 * See `src/lib/seo/sitemap-xml.ts` for why this is a hand-written route
 * handler instead of Next's metadata `generateSitemaps`.
 */
export function GET(): Response {
  return new Response(buildSitemapIndex(getSiteUrl(), routing.locales), {
    headers: { "Content-Type": "application/xml" },
  });
}
