import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const locales = ["en", "ar"] as const;

test.describe("homepage accessibility baseline", () => {
  for (const locale of locales) {
    test(`${locale} homepage has no WCAG 2.2 A/AA axe violations`, async ({ page }) => {
      await page.goto(`/${locale}`);

      // The hero's words fade/slide in over ~1.5s (word-in animation,
      // staggered per word). Scanning mid-animation samples a transient,
      // partially-transparent color and reports a false color-contrast
      // violation for the fully-rendered state. Wait for it to settle.
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll("h1 span > span")).every(
          (element) => getComputedStyle(element).opacity === "1",
        ),
      );

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });
  }
});

test("mobile navigation closes on selection and Escape restores focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");

  const trigger = page.getByRole("button", { name: "Menu" });
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.locator('#nav-menu a[href="#shop"]').click();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL(/#shop$/);
  await expect(trigger).toBeFocused();
  const headerBottom = await page.locator("header").evaluate((element) => element.getBoundingClientRect().bottom);
  const sectionHeadingTop = await page.locator("#shop h2").evaluate((element) => element.getBoundingClientRect().top);
  expect(sectionHeadingTop).toBeGreaterThan(headerBottom);
});

test("the marquee has a working keyboard-accessible pause control", async ({ page }) => {
  await page.goto("/en");

  const pause = page.getByRole("button", { name: "Pause motion" });
  await expect(pause).toBeVisible();
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Resume motion" })).toBeVisible();
});

test("reduced motion disables the marquee and keeps the hero text visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");

  const track = page.getByTestId("marquee-track");
  await expect(track).toHaveCSS("animation-name", "none");
  const heroWords = page.locator("h1 > span > span");
  await expect(heroWords.first()).toHaveCSS("opacity", "1");
  await expect(heroWords.last()).toHaveCSS("opacity", "1");
});

test("concept catalog clearly says items are samples and removes retail affordances", async ({ page }) => {
  await page.goto("/en");

  await expect(page.getByRole("note")).toContainText("not available to buy");
  await expect(page.getByRole("button", { name: /cart/i })).toHaveCount(0);
  await expect(page.getByText("New", { exact: true })).toHaveCount(0);
  await expect(page.locator("article").first()).not.toHaveAttribute("tabindex", "0");
});
