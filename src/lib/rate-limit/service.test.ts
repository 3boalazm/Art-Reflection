import { describe, expect, it } from "vitest";

import { createMemoryRateLimiterFactory } from "./adapters/memory";
import { RATE_LIMIT_PRESETS } from "./presets";
import { checkRateLimit, withRateLimit } from "./service";

describe("checkRateLimit", () => {
  it("allows everything and reports not configured when no factory is given and Upstash env vars are unset", async () => {
    const result = await checkRateLimit(RATE_LIMIT_PRESETS.cartChangesPerIp, "1.2.3.4");
    expect(result.allowed).toBe(true);
    expect(result.configured).toBe(false);
  });

  it("uses the given factory and reports configured when one is provided", async () => {
    const factory = createMemoryRateLimiterFactory();
    const preset = { ...RATE_LIMIT_PRESETS.placeOrderPerCart, limit: 1 };

    const first = await checkRateLimit(preset, "cart-1", factory);
    const second = await checkRateLimit(preset, "cart-1", factory);

    expect(first).toMatchObject({ allowed: true, configured: true });
    expect(second).toMatchObject({ allowed: false, configured: true });
  });
});

describe("withRateLimit", () => {
  // Not typed as `NextRequest` — importing `next/server` here would trip
  // the same `no-restricted-imports` rule `service.ts` itself is exempt
  // from (the exemption is for `service.ts`, not `service.test.ts`); the
  // wrapper only ever reads `.headers` off whatever `keyOf` is given.
  const request = { headers: new Headers() } as never;

  it("calls the handler when under the limit", async () => {
    const factory = createMemoryRateLimiterFactory();
    const preset = { ...RATE_LIMIT_PRESETS.placeOrderPerCart, limit: 1 };
    const handler = withRateLimit(preset, () => "cart-1", () => new Response("ok"), factory);

    const response = await handler(request, undefined);

    expect(await response.text()).toBe("ok");
  });

  it("returns 429 with Retry-After, and never calls the handler, once the limit is exceeded", async () => {
    const factory = createMemoryRateLimiterFactory();
    const preset = { ...RATE_LIMIT_PRESETS.placeOrderPerCart, limit: 1 };
    let handlerCalls = 0;
    const handler = withRateLimit(
      preset,
      () => "cart-1",
      () => {
        handlerCalls += 1;
        return new Response("ok");
      },
      factory,
    );

    await handler(request, undefined);
    const blocked = await handler(request, undefined);

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
    expect(handlerCalls).toBe(1);
  });
});
