import { expect, test } from "@playwright/test";

test("the English homepage renders", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("h1")).toHaveText("ART Reflection");
});

test("the Arabic homepage renders RTL", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
