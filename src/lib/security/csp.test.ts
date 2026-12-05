import { describe, expect, it } from "vitest";

import { buildNonceCsp, generateNonce } from "./csp";

describe("generateNonce", () => {
  it("generates a non-empty base64 string, different each time", () => {
    const first = generateNonce();
    const second = generateNonce();
    expect(first).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(first.length).toBeGreaterThan(0);
    expect(first).not.toBe(second);
  });
});

describe("buildNonceCsp", () => {
  it("embeds the given nonce into script-src and style-src, with strict-dynamic", () => {
    const csp = buildNonceCsp("abc123");
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("style-src 'self' 'nonce-abc123'");
    expect(csp).toContain("object-src 'none'");
  });
});
