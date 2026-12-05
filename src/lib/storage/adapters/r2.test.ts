import { afterEach, describe, expect, it, vi } from "vitest";

import { createR2Adapter } from "./r2";

describe("createR2Adapter", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("reports reachable on a plain HTTP response, even an auth-denied one", async () => {
    global.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 403 }));
    const adapter = createR2Adapter({ accountId: "acct", bucket: "bucket" });

    const result = await adapter.checkReachable();

    expect(result.ok).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      "https://acct.r2.cloudflarestorage.com/bucket",
      expect.objectContaining({ method: "HEAD" }),
    );
  });

  it("reports unreachable on a 5xx response", async () => {
    global.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    const adapter = createR2Adapter({ accountId: "acct", bucket: "bucket" });

    const result = await adapter.checkReachable();

    expect(result).toEqual({ ok: false, detail: "r2 responded 503" });
  });

  it("reports unreachable when the network call itself fails", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("getaddrinfo ENOTFOUND"));
    const adapter = createR2Adapter({ accountId: "acct", bucket: "bucket" });

    const result = await adapter.checkReachable();

    expect(result).toEqual({ ok: false, detail: "getaddrinfo ENOTFOUND" });
  });
});
