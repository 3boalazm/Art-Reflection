import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import type { RateLimitDecision, RateLimiterFactory, RateLimiterPort } from "../port";
import type { RateLimitPreset } from "../presets";

/** 08 §9: "The limiter call has a 300 ms timeout". */
const UPSTASH_TIMEOUT_MS = 300;

export type UpstashConfig = {
  url: string;
  token: string;
};

/**
 * Verified against `@upstash/ratelimit@2.2.4`'s real source
 * (`dist/index.mjs`): on its own, the SDK's `timeout` option makes
 * `.limit()` **fail open** when Redis is too slow — it races the real
 * call against a timer that resolves `{ success: true, reason: "timeout" }`.
 * That's the right default for most presets (08 §9's "fail open" rule),
 * but wrong for the two the spec calls out as fail-closed (magic-link,
 * track-order): this adapter checks `reason === "timeout"` and flips the
 * decision for those. A genuine Redis failure (a thrown error, not a slow
 * response — verified in the same source: `safeEval` lets a real error
 * propagate, it does not convert it to a timeout response) is caught here
 * and classified the same way.
 */
export function createUpstashRateLimiterFactory(config: UpstashConfig): RateLimiterFactory {
  const redis = new Redis({ url: config.url, token: config.token });

  return {
    create(preset: RateLimitPreset): RateLimiterPort {
      const ratelimit = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(preset.limit, `${preset.windowMs} ms`),
        timeout: UPSTASH_TIMEOUT_MS,
        prefix: `art-reflection:${preset.name}`,
      });

      return {
        async limit(key: string): Promise<RateLimitDecision> {
          const fallback = (): RateLimitDecision => ({
            allowed: preset.failMode === "open",
            limit: preset.limit,
            remaining: preset.failMode === "open" ? preset.limit : 0,
            resetAt: Date.now() + preset.windowMs,
            degraded: true,
          });

          try {
            const result = await ratelimit.limit(key);
            if (result.reason === "timeout") {
              return fallback();
            }
            return {
              allowed: result.success,
              limit: result.limit,
              remaining: result.remaining,
              resetAt: result.reset,
            };
          } catch {
            return fallback();
          }
        },
      };
    },
  };
}
