import { expect, test } from "@playwright/test";

/** The status line under the shop heading, e.g. "37 artworks". */
const resultCount = (page: import("@playwright/test").Page) =>
  page.getByRole("status").filter({ hasText: /artworks?$/ });

test.describe("finding a work", () => {
  test("the whole collection is paginated, and every page has works", async ({ page }) => {
    await page.goto("/en/shop");
    await expect(resultCount(page)).toHaveText(/^\d+ artworks$/);

    const first = await page.locator('main a[href*="/art/"]').count();
    expect(first).toBe(12);

    await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL(/page=2/);
    expect(await page.locator('main a[href*="/art/"]').count()).toBeGreaterThan(0);
  });

  test("filters live in the URL, narrow the count and can be removed", async ({ page }) => {
    await page.goto("/en/shop");
    const total = Number((await resultCount(page).innerText()).split(" ")[0]);

    await page.goto("/en/shop?mood=calm&color=blue");
    const narrowed = Number((await resultCount(page).innerText()).split(" ")[0]);
    expect(narrowed).toBeGreaterThan(0);
    expect(narrowed).toBeLessThan(total);

    await page.getByRole("link", { name: "Remove filter: Calm" }).click();
    await expect(page).not.toHaveURL(/mood=calm/);
    await expect(page).toHaveURL(/color=blue/);

    await page.getByRole("link", { name: "Clear all" }).first().click();
    await expect(resultCount(page)).toHaveText(`${total} artworks`);
  });

  test("a filtered listing is noindex and points its canonical at the plain listing", async ({ page }) => {
    await page.goto("/en/shop?mood=calm");

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/shop$/);
  });

  test("search finds a work by its English or Arabic title and says so when nothing matches", async ({ page }) => {
    await page.goto("/en/shop?q=nile");
    await expect(resultCount(page)).toHaveText("1 artwork");

    await page.goto("/en/shop?q=%D8%A7%D9%84%D9%86%D9%8A%D9%84");
    await expect(resultCount(page)).toHaveText("1 artwork");

    await page.goto("/en/shop?q=zzzz-no-such-thing");
    await expect(page.getByRole("heading", { name: "No works match these filters" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Clear all filters" })).toBeVisible();
  });

  test("sorting by price puts the cheapest first, and the order is stable", async ({ page }) => {
    await page.goto("/en/shop?sort=price-asc");
    // The results stream in after the loading skeleton: wait for them before reading.
    const cards = page.locator('main li:has(a[href*="/art/"])');
    await expect(cards.first()).toBeVisible();
    const prices = await cards.evaluateAll((items) =>
      items
        .map((item) => /EGP\s*([\d,]+)/.exec(item.textContent ?? "")?.[1])
        .filter(Boolean)
        .map((value) => Number(String(value).replace(/,/g, ""))),
    );
    expect(prices.length).toBeGreaterThan(3);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test("a collection shows its own works and the first card opens that work", async ({ page }) => {
    await page.goto("/en/collections");
    await page.getByRole("link", { name: /Still blue/ }).first().click();
    await expect(page).toHaveURL(/\/collections\/still-blue$/);
    await expect(page.locator("h1")).toHaveText("Still blue");

    await page.locator('main a[href*="/art/"]').first().click();
    await expect(page).toHaveURL(/\/en\/art\//);
  });
});

test.describe("the product page", () => {
  test("changing size, frame and mount re-prices from the server's rules and keeps the choice in the URL", async ({ page }) => {
    await page.goto("/en/art/nile-at-dusk");
    const price = page.locator("p[aria-live='polite']").first();
    await expect(price).toContainText("EGP");
    const before = await price.innerText();

    // Customers click the choice's label; the radio itself is visually hidden.
    await page.locator("label", { has: page.getByRole("radio", { name: /A2/ }) }).click();
    await expect(page).toHaveURL(/size=A2/);
    await expect(price).not.toHaveText(before);

    await page.locator("label", { has: page.getByRole("radio", { name: /No frame/ }) }).click();
    await expect(page).toHaveURL(/frame=none/);
    await expect(page.getByText("A mount needs a frame.")).toBeVisible();
  });

  test("a configuration in the URL is the configuration on the page", async ({ page }) => {
    await page.goto("/en/art/nile-at-dusk?size=A4&frame=BLACK&mount=WHITE");
    await expect(page.getByRole("radio", { name: /A4/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: /Black/ })).toBeChecked();
  });

  test("the artwork is described to assistive technology in the page's language", async ({ page }) => {
    await page.goto("/ar/art/nile-at-dusk");
    await expect(page.locator("main img").first()).toHaveAttribute("alt", /النيل/);
    await page.goto("/en/art/nile-at-dusk");
    await expect(page.locator("main img").first()).toHaveAttribute("alt", /Nile/);
  });

  test("structured data names the work and never an invented offer or rating", async ({ page }) => {
    await page.goto("/en/art/nile-at-dusk");
    const json = await page.locator('script[type="application/ld+json"]').first().innerText();
    const data = JSON.parse(json) as Record<string, unknown>;
    expect(data["@type"]).toBe("VisualArtwork");
    expect(data).not.toHaveProperty("offers");
    expect(data).not.toHaveProperty("aggregateRating");
    expect(data).not.toHaveProperty("review");
  });
});

test.describe("the Arabic storefront", () => {
  test("mirrors the interface, never the framed art, and uses Western digits", async ({ page }) => {
    await page.goto("/ar/art/nile-at-dusk");

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const frame = page.locator('main [dir="ltr"]').first();
    await expect(frame).toBeVisible();

    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/[٠-٩]/);
    expect(text).toMatch(/\d/);
  });

  test("has no horizontal scroll at 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of ["", "/shop", "/art/nile-at-dusk", "/collections"]) {
      await page.goto(`/ar${path}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `/ar${path}`).toBeLessThanOrEqual(0);
    }
  });
});
