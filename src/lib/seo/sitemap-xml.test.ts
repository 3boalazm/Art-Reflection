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
  const lastModified = new Date("2026-12-05T00:00:00.000Z");

  it("lists its own locale home as the loc (regression: every locale once listed the default)", () => {
    expect(buildLocaleSitemap(SITE, "ar", LOCALES, "en", lastModified)).toContain(
      `<loc>${SITE}/ar</loc>`,
    );
    expect(buildLocaleSitemap(SITE, "en", LOCALES, "en", lastModified)).toContain(
      `<loc>${SITE}/en</loc>`,
    );
  });

  it("carries en, ar and x-default alternates", () => {
    const xml = buildLocaleSitemap(SITE, "ar", LOCALES, "en", lastModified);
    expect(xml).toContain(`hreflang="en" href="${SITE}/en"`);
    expect(xml).toContain(`hreflang="ar" href="${SITE}/ar"`);
    expect(xml).toContain(`hreflang="x-default" href="${SITE}/en"`);
    expect(xml).toContain("<lastmod>2026-12-05T00:00:00.000Z</lastmod>");
  });
});
