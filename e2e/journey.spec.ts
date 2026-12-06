import { expect, test } from "@playwright/test";

/**
 * The connected journeys, end to end against the in-memory backend:
 * discovery to product to cart to checkout to an order request, and the Wall
 * Studio to a wall group in the cart. The store runs in preview mode, so the
 * order that comes out is a request and says so: it is not paid.
 */

test("browse, configure, add to cart, check out as an order request", async ({ page }) => {
  await page.goto("/en/shop");
  await page.getByRole("link", { name: "Nile at Dusk" }).first().click();
  await expect(page).toHaveURL(/\/en\/art\/nile-at-dusk/);

  await page.locator("label", { has: page.getByRole("radio", { name: /A2/ }) }).click();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to your cart")).toBeVisible();

  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { name: "Nile at Dusk" })).toBeVisible();
  await expect(page.getByText(/Agreed when we confirm/)).toBeVisible();

  await page.goto("/en/checkout");
  // Submitting an empty form lists what is missing and sends nothing.
  await page.getByRole("button", { name: "Send order request" }).click();
  await expect(page.getByText("Enter your full name.").first()).toBeVisible();
  await expect(page).toHaveURL(/\/en\/checkout$/);

  await page.getByLabel("Full name").fill("Test Customer");
  await page.getByLabel("Mobile number").fill("01012345678");
  await page.getByLabel("Governorate").selectOption({ index: 1 });
  await page.getByLabel("City or area").fill("Zamalek");
  await page.getByLabel("Street").fill("26 July Street");
  await page.getByLabel("Building").fill("12");
  await page.getByRole("button", { name: "Send order request" }).click();

  await expect(page).toHaveURL(/\/en\/checkout\/confirmation\/\d+/);
  // An order request, never a paid order: the page says so in words.
  await expect(page.getByText("This is an order request, not a confirmed order yet. Nothing has been paid.")).toBeVisible();
  await expect(page.getByText("Nothing has been paid and nothing is owed.")).toBeVisible();
});

test("a wall built in the Studio lands in the cart as a wall group", async ({ page }) => {
  await page.goto("/en/studio/wall?art=nile-at-dusk&size=A2&frame=black&mount=none");
  await expect(page.getByRole("group", { name: /with 1 piece/ })).toBeVisible();

  await page.getByRole("tab", { name: "Art" }).click();
  await page.getByRole("button", { name: "Add Grid Study No. 4 to the wall" }).click();
  await expect(page.getByRole("group", { name: /with 2 pieces/ })).toBeVisible();

  await page.getByRole("button", { name: "Add wall to cart" }).locator("visible=true").first().click();
  await expect(page.getByText("Wall added to your cart").first()).toBeVisible();

  await page.goto("/en/cart");
  await expect(page.getByRole("heading", { name: "Walls from the Wall Studio" })).toBeVisible();
  await expect(page.getByText(/2 pieces · wall 400 × 280 cm/)).toBeVisible();
});
