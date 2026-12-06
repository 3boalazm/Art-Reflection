import { routing } from "@/i18n/routing";
import { buildLocaleSitemap } from "@/lib/seo/sitemap-xml";
import { sitemapPaths } from "@/lib/seo/sitemap-paths";
import { getSiteUrl } from "@/lib/seo/site-url";

/** English sitemap document, referenced by `/sitemap.xml` (02 §5, CNT-08). */
export async function GET(): Promise<Response> {
  return new Response(
    buildLocaleSitemap(getSiteUrl(), "en", routing.locales, routing.defaultLocale, await sitemapPaths()),
    { headers: { "Content-Type": "application/xml" } },
  );
}
