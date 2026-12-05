import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RateLimitPreset } from "../presets";
import { createMemoryRateLimiterFactory } from "./memory";

const preset: RateLimitPreset = { name: "test-preset", limit: 2, windowMs: 1_000, failMode: "open" };

describe("createMemoryRateLimiterFactory", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("allows up to the limit, then blocks within the same window", async () => {
    const limiter = createMemoryRateLimiterFactory().create(preset);

    expect((await limiter.limit("key-1")).allowed).toBe(true);
    expect((await limiter.limit("key-1")).allowed).toBe(true);
    const third = await limiter.limit("key-1");
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });

  it("keeps separate counters per key", async () => {
    const limiter = createMemoryRateLimiterFactory().create(preset);

    await limiter.limit("key-a");
    await limiter.limit("key-a");
    const keyB = await limiter.limit("key-b");

    expect(keyB.allowed).toBe(true);
  });

  it("resets once the window passes", async () => {
    const limiter = createMemoryRateLimiterFactory().create(preset);

    await limiter.limit("key-1");
    await limiter.limit("key-1");
    expect((await limiter.limit("key-1")).allowed).toBe(false);

    vi.advanceTimersByTime(preset.windowMs + 1);

    expect((await limiter.limit("key-1")).allowed).toBe(true);
  });
});
