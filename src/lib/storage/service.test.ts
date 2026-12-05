import { describe, expect, it } from "vitest";

import { createFakeReachabilityAdapter } from "./adapters/fake";
import { checkR2Reachable } from "./service";

describe("checkR2Reachable", () => {
  it("reports not configured, and ok, when no adapter is given and env vars are unset", async () => {
    const result = await checkR2Reachable();
    expect(result.configured).toBe(false);
    expect(result.ok).toBe(true);
  });

  it("reports the given adapter's result as configured", async () => {
    const adapter = createFakeReachabilityAdapter({ ok: false, detail: "timed out" });
    const result = await checkR2Reachable(adapter);
    expect(result).toEqual({ ok: false, detail: "timed out", configured: true });
  });
});
