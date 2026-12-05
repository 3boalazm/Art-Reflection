import type { RateLimitPreset } from "./presets";

export type RateLimitDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Epoch ms when the window this decision belongs to resets. */
  resetAt: number;
  /** Set when the real check couldn't run (Upstash slow/unreachable) and this decision came from the preset's fail-open/fail-closed policy instead of a real count. */
  degraded?: boolean;
};

export interface RateLimiterPort {
  limit(key: string): Promise<RateLimitDecision>;
}

export interface RateLimiterFactory {
  create(preset: RateLimitPreset): RateLimiterPort;
}
