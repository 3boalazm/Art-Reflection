import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";

import { isExpectedOutcomeError } from "@/lib/observability/expected-outcome";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

/**
 * Next.js calls this for an error it caught itself (a render or route
 * handler that threw). An `ExpectedOutcomeError` is reported at `"warning"`
 * — see `src/lib/observability/expected-outcome.ts` for why `level` and
 * `mechanism` need two separate calls, not one. Anything else goes through
 * Sentry's own `captureRequestError`, unchanged.
 */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  if (isExpectedOutcomeError(error)) {
    Sentry.withScope((scope) => {
      scope.setLevel("warning");
      scope.setExtras(error.context ?? {});
      scope.setContext("nextjs", {
        request_path: request.path,
        router_kind: context.routerKind,
        router_path: context.routePath,
        route_type: context.routeType,
      });
      Sentry.captureException(error, {
        mechanism: { handled: true, type: "expected-outcome" },
      });
    });
    return;
  }
  return Sentry.captureRequestError(error, request, context);
};
