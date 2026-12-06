import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const locales = ["en", "ar"] as const;
const pages = ["", "/shop", "/shop?mood=calm", "/collections", "/collections/quiet-horizons", "/art/nile-at-dusk", "/about", "/help"];

test.describe("WCAG 2.2 A/AA axe baseline", () => {
  // Motion is switched off so a scan never samples a half-faded element.
  test.use({ reducedMotion: "reduce" });

  for (const locale of locales) {
    for (const path of pages) {
      test(`${locale}${path || "/"} has no axe violations`, async ({ page }) => {
        await page.goto(`/${locale}${path}`);
        await page.waitForLoadState("networkidle");

        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();

        expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
      });
    }
  }
});

test("the skip link is the first tab stop and moves focus to the main content", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("Tab");

  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#main")).toBeFocused();
});

test("the mobile menu opens as a dialog, closes with Escape and returns focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");

  const trigger = page.getByRole("button", { name: "Menu" });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.getByRole("dialog").getByRole("link", { name: "Shop" }).click();
  await expect(page).toHaveURL(/\/en\/shop$/);
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("reduced motion leaves every entrance finished and the page fully visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");

  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll("main *"))
      .filter((element) => getComputedStyle(element).opacity === "0")
      .map((element) => element.tagName),
  );
  expect(hidden).toEqual([]);
});

test("the store never claims to sell what it only takes requests for", async ({ page }) => {
  await page.goto("/en/art/nile-at-dusk");

  await expect(page.getByRole("note").first()).toContainText("nothing is charged");
  await expect(page.getByText(/pay now|buy now|secure checkout/i)).toHaveCount(0);
  await expect(page.getByText("Preview price.")).toBeVisible();
});
