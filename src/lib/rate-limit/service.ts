import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { serverEnv } from "@/lib/env";

import { createUpstashRateLimiterFactory } from "./adapters/upstash";
import type { RateLimitDecision, RateLimiterFactory } from "./port";
import type { RateLimitPreset } from "./presets";

let cachedFactory: RateLimiterFactory | null = null;

function resolveFactory(): RateLimiterFactory | null {
  if (cachedFactory) {
    return cachedFactory;
  }
  if (!serverEnv.UPSTASH_REDIS_REST_URL || !serverEnv.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  cachedFactory = createUpstashRateLimiterFactory({
    url: serverEnv.UPSTASH_REDIS_REST_URL,
    token: serverEnv.UPSTASH_REDIS_REST_TOKEN,
  });
  return cachedFactory;
}

export type RateLimitCheck = RateLimitDecision & { configured: boolean };

/**
 * Checks `preset` for `key` (the cart id, IP, email — whatever that
 * preset's row in 08 §9 keys on). Upstash isn't configured in every
 * environment yet, and nothing calls this from a real route yet either
 * (`presets.ts` explains why) — `configured: false` with everything
 * allowed is the same "no-op until wired up" pattern `sentry.server.config`
 * and `src/lib/storage/service.ts` already use, not a placeholder.
 */
export async function checkRateLimit(preset: RateLimitPreset, key: string, factoryOverride?: RateLimiterFactory): Promise<RateLimitCheck> {
  const factory = factoryOverride ?? resolveFactory();
  if (!factory) {
    return {
      allowed: true,
      limit: preset.limit,
      remaining: preset.limit,
      resetAt: Date.now() + preset.windowMs,
      configured: false,
    };
  }

  const decision = await factory.create(preset).limit(key);
  return { ...decision, configured: true };
}

type RouteHandler<Context> = (request: NextRequest, context: Context) => Promise<Response> | Response;

/**
 * Wraps a route handler so the rate-limit check in ADR 0007 ("every
 * sensitive route goes through the shared `route()` wrapper ... so the
 * check is never forgotten on a new handler") is never hand-rolled per
 * route. `next/server` lives here, not in a plain `src/lib` file, for the
 * same reason `payload`/Payload imports live in `queries.ts` — this is the
 * file `eslint.config.mjs` exempts for it (08 §3).
 *
 * Not imported by any route yet — there is no sensitive route to wrap
 * (CLAUDE.md: don't build placeholder business routes); this is the
 * ready, tested wrapper the first one calls.
 */
export function withRateLimit<Context>(
  preset: RateLimitPreset,
  keyOf: (request: NextRequest) => string,
  handler: RouteHandler<Context>,
  factoryOverride?: RateLimiterFactory,
): RouteHandler<Context> {
  return async (request, context) => {
    const decision = await checkRateLimit(preset, keyOf(request), factoryOverride);
    if (!decision.allowed) {
      const retryAfterSeconds = Math.max(Math.ceil((decision.resetAt - Date.now()) / 1000), 1);
      return NextResponse.json(
        { error: "rate_limited" },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
      );
    }
    return handler(request, context);
  };
}
