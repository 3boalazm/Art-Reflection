import type { RateLimitDecision, RateLimiterFactory, RateLimiterPort } from "../port";
import type { RateLimitPreset } from "../presets";

type Window = { count: number; windowStart: number };

/**
 * For tests: an in-memory fixed-window limiter. No network, deterministic,
 * and keeps its own counters per `(preset, key)` so one instance can stand
 * in for the whole Upstash-backed store across a test.
 */
export function createMemoryRateLimiterFactory(): RateLimiterFactory {
  const windows = new Map<string, Window>();

  return {
    create(preset: RateLimitPreset): RateLimiterPort {
      return {
        async limit(key: string): Promise<RateLimitDecision> {
          const now = Date.now();
          const mapKey = `${preset.name}:${key}`;
          const existing = windows.get(mapKey);
          const inCurrentWindow = existing && now - existing.windowStart < preset.windowMs;
          const windowStart = inCurrentWindow ? existing.windowStart : now;
          const count = inCurrentWindow ? existing.count + 1 : 1;
          windows.set(mapKey, { count, windowStart });

          return {
            allowed: count <= preset.limit,
            limit: preset.limit,
            remaining: Math.max(preset.limit - count, 0),
            resetAt: windowStart + preset.windowMs,
          };
        },
      };
    },
  };
}
