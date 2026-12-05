import { routing } from "@/i18n/routing";
import { buildLocaleSitemap } from "@/lib/seo/sitemap-xml";
import { getSiteUrl } from "@/lib/seo/site-url";

/** English sitemap document, referenced by `/sitemap.xml` (02 §5, CNT-08). */
export function GET(): Response {
  return new Response(
    buildLocaleSitemap(getSiteUrl(), "en", routing.locales, routing.defaultLocale, new Date()),
    { headers: { "Content-Type": "application/xml" } },
  );
}
