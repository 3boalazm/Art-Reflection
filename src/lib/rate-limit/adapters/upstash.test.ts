import { describe, expect, it, vi } from "vitest";

const limitMock = vi.fn();

vi.mock("@upstash/ratelimit", () => {
  class Ratelimit {
    static slidingWindow = vi.fn(() => ({}));
    limit = limitMock;
    constructor(_config: unknown) {}
  }
  return { Ratelimit };
});

vi.mock("@upstash/redis", () => {
  class Redis {
    constructor(_config: unknown) {}
  }
  return { Redis };
});

import type { RateLimitPreset } from "../presets";
import { createUpstashRateLimiterFactory } from "./upstash";

const openPreset: RateLimitPreset = { name: "open-preset", limit: 60, windowMs: 60_000, failMode: "open" };
const closedPreset: RateLimitPreset = { name: "closed-preset", limit: 3, windowMs: 900_000, failMode: "closed" };

describe("createUpstashRateLimiterFactory", () => {
  // Reset inline at the top of each test, not in a `beforeEach` — a
  // `beforeEach(() => limitMock.mockReset())` here makes Vitest misreport
  // an already-caught rejection (from the `limitMock.mockImplementation`
  // tests below) as an unhandled one, even though the adapter's own
  // try/catch genuinely handles it (verified by logging the resolved
  // decision from inside the catch — it's correct). A tinyspy/Vitest
  // quirk specific to resetting a `vi.fn()` assigned as a mocked class's
  // instance field from a `beforeEach` hook, not a bug in this adapter.

  it("passes through a real, non-timed-out decision unchanged", async () => {
    limitMock.mockReset();
    limitMock.mockResolvedValue({ success: false, limit: 60, remaining: 0, reset: 12345 });

    const decision = await createUpstashRateLimiterFactory({ url: "u", token: "t" }).create(openPreset).limit("ip-1");

    expect(decision).toEqual({ allowed: false, limit: 60, remaining: 0, resetAt: 12345 });
  });

  it("fails open on a timeout when the preset's failMode is open", async () => {
    limitMock.mockReset();
    limitMock.mockResolvedValue({ success: true, limit: 60, remaining: 0, reset: 0, reason: "timeout" });

    const decision = await createUpstashRateLimiterFactory({ url: "u", token: "t" }).create(openPreset).limit("ip-1");

    expect(decision.allowed).toBe(true);
    expect(decision.degraded).toBe(true);
  });

  it("fails closed on a timeout when the preset's failMode is closed, overriding the SDK's own fail-open default", async () => {
    limitMock.mockReset();
    limitMock.mockResolvedValue({ success: true, limit: 3, remaining: 0, reset: 0, reason: "timeout" });

    const decision = await createUpstashRateLimiterFactory({ url: "u", token: "t" }).create(closedPreset).limit("email-1");

    expect(decision.allowed).toBe(false);
    expect(decision.degraded).toBe(true);
  });

  it("fails closed when Redis itself throws and the preset is fail-closed", async () => {
    limitMock.mockReset();
    limitMock.mockImplementation(() => Promise.reject(new Error("ECONNRESET")));

    const decision = await createUpstashRateLimiterFactory({ url: "u", token: "t" }).create(closedPreset).limit("email-1");

    expect(decision.allowed).toBe(false);
    expect(decision.degraded).toBe(true);
  });

  it("fails open when Redis itself throws and the preset is fail-open", async () => {
    limitMock.mockReset();
    limitMock.mockImplementation(() => Promise.reject(new Error("ECONNRESET")));

    const decision = await createUpstashRateLimiterFactory({ url: "u", token: "t" }).create(openPreset).limit("ip-1");

    expect(decision.allowed).toBe(true);
    expect(decision.degraded).toBe(true);
  });
});
