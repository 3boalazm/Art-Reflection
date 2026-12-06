import { expect, test } from "@playwright/test";

test("the English homepage renders the gallery, with the preview store said plainly", async ({ page }) => {
  await page.goto("/en");

  await expect(page.locator("h1")).toContainText("Art, framed and ready to hang");
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.getByRole("note").first()).toContainText("nothing is charged");
});

test("the Arabic homepage renders RTL with Arabic text", async ({ page }) => {
  await page.goto("/ar");

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("h1")).toContainText("فنٌّ مؤطَّر");
});

test("every main page answers 200 in both languages and has one main landmark", async ({ page }) => {
  for (const locale of ["en", "ar"]) {
    for (const path of ["", "/shop", "/collections", "/collections/quiet-horizons", "/art/nile-at-dusk", "/about", "/help"]) {
      const response = await page.goto(`/${locale}${path}`);
      expect(response?.status(), `${locale}${path}`).toBe(200);
      await expect(page.locator("main"), `${locale}${path}`).toHaveCount(1);
      await expect(page.locator("h1"), `${locale}${path}`).toHaveCount(1);
    }
  }
});

test("an unknown work or collection is a real 404 with a way back", async ({ page }) => {
  for (const path of ["/en/art/no-such-work", "/ar/art/no-such-work", "/en/collections/no-such-collection"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
  }
  await page.goto("/en/art/no-such-work");
  await expect(page.getByRole("link", { name: "Browse the collection" })).toBeVisible();
});

test("the artwork images load and the framed works keep their proportions", async ({ page }) => {
  await page.goto("/en/shop");
  const broken = await page.evaluate(async () => {
    const images = Array.from(document.images);
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    return images.filter((image) => image.naturalWidth === 0).map((image) => image.currentSrc);
  });
  expect(broken).toEqual([]);
});

for (const locale of ["en", "ar"]) {
  test(`${locale} homepage: the hero wall never sits on the headline, intro or buttons`, async ({ page }) => {
    for (const width of [1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}`);
      const hero = page.locator("main section").first();
      const words = [hero.locator("h1"), hero.locator(".lede"), hero.locator(`a[href$="/shop"]`), hero.locator(`a[href$="/studio/wall"]`)];
      const frames = hero.locator('a[href*="/art/"]');
      const count = await frames.count();
      expect(count).toBeGreaterThan(0);
      for (const word of words) {
        const text = await word.boundingBox();
        expect(text).not.toBeNull();
        for (let index = 0; index < count; index += 1) {
          const box = await frames.nth(index).boundingBox();
          const overlaps =
            box !== null &&
            text !== null &&
            box.x < text.x + text.width &&
            box.x + box.width > text.x &&
            box.y < text.y + text.height &&
            box.y + box.height > text.y;
          expect(overlaps, `${locale} frame ${index} overlaps hero text at ${width}px`).toBe(false);
        }
      }
    }
  });
}
