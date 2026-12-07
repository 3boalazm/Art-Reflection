import { expect, test } from "@playwright/test";

// CNT-08 plumbing, verified against the production server CI builds:
// robots.txt per 02 §5, /sitemap.xml as a per-locale index, the web app
// manifest, and per-locale home metadata (description, canonical, OG).

test("robots.txt disallows private paths per locale and names the sitemap", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const body = await response.text();

  expect(body).toContain("Disallow: /en/checkout");
  expect(body).toContain("Disallow: /ar/checkout");
  expect(body).toContain("Disallow: /admin");
  expect(body).toContain("Disallow: /api/");
  expect(body).toContain("Allow: /api/og/");
  expect(body).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
});

test("/sitemap.xml is an index of the per-locale sitemaps", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const body = await response.text();

  expect(body).toContain("<sitemapindex");
  expect(body).toContain("/sitemap/en.xml");
  expect(body).toContain("/sitemap/ar.xml");
});

test("each locale sitemap lists its own pages, works and collections, and nothing private", async ({ request }) => {
  const en = await (await request.get("/sitemap/en.xml")).text();
  expect(en).toMatch(/<loc>https?:\/\/[^<]+\/en<\/loc>/);
  expect(en).toMatch(/<loc>[^<]+\/en\/shop<\/loc>/);
  expect(en).toMatch(/<loc>[^<]+\/en\/art\/nile-at-dusk<\/loc>/);
  expect(en).toMatch(/<loc>[^<]+\/en\/collections\/quiet-horizons<\/loc>/);
  expect(en).not.toMatch(/\/(cart|checkout|studio)/);
  expect(en).not.toMatch(/<loc>[^<]*\?/);

  // Regression: a Promise-id bug once made every locale sitemap list the default locale's URLs.
  const ar = await (await request.get("/sitemap/ar.xml")).text();
  expect(ar).toMatch(/<loc>[^<]+\/ar\/art\/nile-at-dusk<\/loc>/);
  expect(ar).not.toMatch(/<loc>[^<]+\/en\//);
});

test("the web app manifest is served", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  const manifest = (await response.json()) as { name?: string; icons?: unknown[] };
  expect(manifest.name).toBe("ART Reflection");
  expect(manifest.icons?.length).toBeGreaterThan(0);
});

test("the English home carries description, canonical and OG metadata", async ({ page }) => {
  await page.goto("/en");

  const description = await page.locator('meta[name="description"]').getAttribute("content");
  expect(description).toBeTruthy();

  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toContain("/en");

  const ogTitle = await page.locator('meta[property="og:title"]').getAttribute("content");
  expect(ogTitle).toBeTruthy();
});

test("the Arabic home carries Arabic metadata with hreflang alternates", async ({ page }) => {
  await page.goto("/ar");

  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toContain("/ar");

  const enAlternate = page.locator('link[rel="alternate"][hreflang="en"]');
  await expect(enAlternate).toHaveCount(1);
});

test("each language shares its own logo card, and both cards exist", async ({ page, request }) => {
  const cards: Record<string, string> = {};
  for (const locale of ["en", "ar"]) {
    await page.goto(`/${locale}`);
    const url = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    expect(url, locale).toBeTruthy();
    cards[locale] = new URL(url!).pathname;
    const response = await request.get(cards[locale]!);
    expect(response.status(), cards[locale]).toBe(200);
    expect(response.headers()["content-type"], cards[locale]).toContain("image/jpeg");
  }
  expect(cards.en).toBe("/images/og/default.jpg");
  expect(cards.ar).toBe("/images/og/default-ar.jpg");
});
