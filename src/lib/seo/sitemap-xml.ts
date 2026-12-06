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
 * One locale's sitemap document: every canonical, indexable 200 URL the
 * storefront has, each with en/ar/x-default alternates. `paths` are
 * locale-less ("" is the home page, "/shop" the listing, "/art/nile-at-dusk"
 * a work). Filtered listings, the cart, checkout and order pages never
 * belong here.
 *
 * No `<lastmod>`: nothing carries a real modified date yet, and stamping
 * "now" on every request would tell crawlers every page changed on every
 * visit. Add it when entries carry a real updated-at.
 */
export function buildLocaleSitemap(
  siteUrl: string,
  locale: string,
  locales: readonly string[],
  defaultLocale: string,
  paths: readonly string[] = [""],
): string {
  const site = escapeXml(siteUrl);
  const entry = (path: string) => {
    const safe = path.split("/").map((part) => escapeXml(encodeURIComponent(decodeURIComponent(part)))).join("/");
    const alternates = [
      ...locales.map((alternate) => `<xhtml:link rel="alternate" hreflang="${alternate}" href="${site}/${alternate}${safe}" />`),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${site}/${defaultLocale}${safe}" />`,
    ].join("");
    return `<url>
<loc>${site}/${locale}${safe}</loc>
${alternates}
</url>
`;
  };

  return (
    `<?xml version="1.0" encoding="UTF-8"?>
` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
` +
    paths.map(entry).join("") +
    `</urlset>
`
  );
}
