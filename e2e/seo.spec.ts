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

test("each locale sitemap lists its own home URL", async ({ request }) => {
  const en = await request.get("/sitemap/en.xml");
  expect(en.status()).toBe(200);
  expect(await en.text()).toContain("<loc>https://art-reflection.vercel.app/en</loc>");

  const ar = await request.get("/sitemap/ar.xml");
  expect(ar.status()).toBe(200);
  // Regression: the metadata-route sitemap index used to fall through to
  // [locale] (404), and a Promise-id bug made every locale sitemap list
  // the default locale's URL. These assertions pin both.
  expect(await ar.text()).toContain("<loc>https://art-reflection.vercel.app/ar</loc>");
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
