import { expect, test } from "@playwright/test";

// `/shop` doesn't exist yet (catalog pages are CAT-01+) — the redirect
// itself is what's under test here, resolved entirely by the proxy before
// Next.js ever looks for a page, so the destination not existing is fine.
test("an unprefixed path negotiates by Accept-Language and redirects once (307)", async ({
  request,
}) => {
  const response = await request.get("/shop?sort=newest", {
    headers: { "accept-language": "ar" },
    maxRedirects: 0,
  });

  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/ar/shop?sort=newest");
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  const vary = response.headers().vary ?? "";
  expect(vary).toContain("Cookie");
  expect(vary).toContain("Accept-Language");
});

// `/shop` has no real page yet, so this swaps in `/en`, an existing page,
// to prove the same rule: a prefixed URL keeps its own language regardless
// of cookie — nothing switches language once the locale is in the URL.
test("a prefixed URL stays in its own language regardless of cookie", async ({ request }) => {
  const response = await request.get("/en", {
    headers: { cookie: "NEXT_LOCALE=ar" },
    maxRedirects: 0,
  });

  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain('lang="en"');
  expect(html).toContain('dir="ltr"');
});

test("an uppercase, unprefixed path redirects once straight to its negotiated destination (308)", async ({
  request,
}) => {
  const response = await request.get("/Shop?sort=newest", {
    headers: { "accept-language": "ar" },
    maxRedirects: 0,
  });

  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/ar/shop?sort=newest");
});

test("an uppercase, already-prefixed path redirects once to lowercase (308)", async ({
  request,
}) => {
  const response = await request.get("/EN/SHOP", { maxRedirects: 0 });

  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/en/shop");
});

test("a trailing slash redirects to the canonical path without one", async ({ request }) => {
  const response = await request.get("/en/", { maxRedirects: 0 });

  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/en");
});
