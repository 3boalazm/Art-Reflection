import { describe, expect, it } from "vitest";

import { buildLocaleSitemap, buildSitemapIndex } from "./sitemap-xml";

const SITE = "https://art-reflection.example.com";
const LOCALES = ["en", "ar"] as const;

describe("buildSitemapIndex", () => {
  it("is a sitemapindex pointing at each locale document", () => {
    const xml = buildSitemapIndex(SITE, LOCALES);
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain(`<loc>${SITE}/sitemap/en.xml</loc>`);
    expect(xml).toContain(`<loc>${SITE}/sitemap/ar.xml</loc>`);
  });
});

describe("buildLocaleSitemap", () => {
  it("lists its own locale home as the loc (regression: every locale once listed the default)", () => {
    expect(buildLocaleSitemap(SITE, "ar", LOCALES, "en")).toContain(`<loc>${SITE}/ar</loc>`);
    expect(buildLocaleSitemap(SITE, "en", LOCALES, "en")).toContain(`<loc>${SITE}/en</loc>`);
  });

  it("carries en, ar and x-default alternates, and no fabricated lastmod", () => {
    const xml = buildLocaleSitemap(SITE, "ar", LOCALES, "en");
    expect(xml).toContain(`hreflang="en" href="${SITE}/en"`);
    expect(xml).toContain(`hreflang="ar" href="${SITE}/ar"`);
    expect(xml).toContain(`hreflang="x-default" href="${SITE}/en"`);
    // No real modified date exists for the home page yet; stamping "now"
    // on every request would mislead crawlers (review round 2, P2).
    expect(xml).not.toContain("<lastmod>");
  });

  it("lists every given path once per locale, each with alternates for the same path", () => {
    const xml = buildLocaleSitemap(SITE, "ar", LOCALES, "en", ["", "/shop", "/art/nile-at-dusk"]);
    expect(xml).toContain(`<loc>${SITE}/ar</loc>`);
    expect(xml).toContain(`<loc>${SITE}/ar/shop</loc>`);
    expect(xml).toContain(`<loc>${SITE}/ar/art/nile-at-dusk</loc>`);
    expect(xml).toContain(`hreflang="en" href="${SITE}/en/art/nile-at-dusk"`);
    expect(xml).toContain(`hreflang="x-default" href="${SITE}/en/art/nile-at-dusk"`);
    expect(xml.match(/<url>/g)).toHaveLength(3);
  });
});
