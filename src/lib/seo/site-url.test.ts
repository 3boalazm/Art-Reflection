import { afterEach, describe, expect, it } from "vitest";

import { getSiteUrl } from "./site-url";

const original = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  process.env.NEXT_PUBLIC_SITE_URL = original;
});

describe("getSiteUrl", () => {
  it("falls back to the production host when the variable is unset", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(getSiteUrl()).toBe("https://art-reflection.vercel.app");
  });

  it("strips a trailing slash (and any path) down to the origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://art-reflection.example.com/";
    expect(getSiteUrl()).toBe("https://art-reflection.example.com");
  });

  it("falls back instead of throwing on a malformed value", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "not a url";
    expect(getSiteUrl()).toBe("https://art-reflection.vercel.app");
  });
});
