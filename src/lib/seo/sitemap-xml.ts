/**
 * Sitemap XML builders for `/sitemap.xml` (index) and the per-locale
 * documents it references (02 §5, CNT-08). Pure string building — the
 * route handlers in `src/app/sitemap.xml` and `src/app/sitemap/{en,ar}.xml`
 * are thin wrappers around these, which keeps the XML shape unit-testable.
 *
 * Hand-written instead of Next's metadata `generateSitemaps`: with the
 * `(frontend)/[locale]` segment present, the generated index route fell
 * through to `[locale]` and answered 404 — verified against both a dev
 * server and a production build. Static route-handler paths win over the
 * dynamic segment deterministically.
 */

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** `/sitemap.xml`: index pointing at each locale's sitemap document. */
export function buildSitemapIndex(siteUrl: string, locales: readonly string[]): string {
  const sitemaps = locales
    .map(
      (locale) =>
        `  <sitemap><loc>${escapeXml(siteUrl)}/sitemap/${locale}.xml</loc></sitemap>`,
    )
    .join("\n");

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemaps}\n</sitemapindex>\n`
  );
}

/**
 * One locale's sitemap document. Only the home page exists today, so it
 * lists just that URL (with en/ar/x-default alternates); catalog entries
 * join here as collections land — canonical, indexable 200 URLs only.
 *
 * No `<lastmod>` yet: the home page has no real modified date, and stamping
 * "now" on every request would tell crawlers the page changed on every
 * visit. Add lastmod when entries carry a real updated-at (artworks will).
 */
export function buildLocaleSitemap(
  siteUrl: string,
  locale: string,
  locales: readonly string[],
  defaultLocale: string,
): string {
  const alternates = [
    ...locales.map(
      (alternate) =>
        `<xhtml:link rel="alternate" hreflang="${alternate}" href="${escapeXml(siteUrl)}/${alternate}" />`,
    ),
    `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(siteUrl)}/${defaultLocale}" />`,
  ].join("");

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    `<url>\n` +
    `<loc>${escapeXml(siteUrl)}/${locale}</loc>\n` +
    `${alternates}\n` +
    `</url>\n</urlset>\n`
  );
}
