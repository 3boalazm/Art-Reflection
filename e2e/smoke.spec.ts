import { expect, test } from "@playwright/test";

test("the English homepage renders", async ({ page }) => {
  await page.goto("/en");
  // The hero headline (ported from the design prototype, 2a1b74f),
  // not the F-01 skeleton's placeholder text this test originally checked.
  await expect(page.locator("h1")).toContainText("Egyptian");
  await expect(page.getByRole("note")).toContainText("not available to buy");
});

test("the Arabic homepage renders RTL", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
