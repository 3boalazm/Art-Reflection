import * as Sentry from "@sentry/nextjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { onRequestError } from "./instrumentation";
import { ExpectedOutcomeError } from "./lib/observability/expected-outcome";

type MockScope = { setLevel: ReturnType<typeof vi.fn>; setExtras: ReturnType<typeof vi.fn>; setContext: ReturnType<typeof vi.fn> };

vi.mock("@sentry/nextjs", () => {
  const scope: MockScope = { setLevel: vi.fn(), setExtras: vi.fn(), setContext: vi.fn() };
  return {
    captureException: vi.fn(() => "exception-event-id"),
    captureRequestError: vi.fn(),
    withScope: vi.fn((fn: (scope: MockScope) => void) => fn(scope)),
    __scope: scope,
  };
});

const requestInfo = { path: "/api/checkout", method: "POST", headers: {} };
const errorContext = {
  routerKind: "App Router" as const,
  routePath: "/api/checkout",
  routeType: "route" as const,
  revalidateReason: undefined,
};

describe("onRequestError", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reports an ExpectedOutcomeError at warning level and never calls Sentry's own captureRequestError", () => {
    const error = new ExpectedOutcomeError("card declined", { reason: "insufficient_funds" });

    onRequestError(error, requestInfo, errorContext);

    const scope = (Sentry as unknown as { __scope: MockScope }).__scope;
    expect(scope.setLevel).toHaveBeenCalledWith("warning");
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      mechanism: { handled: true, type: "expected-outcome" },
    });
    expect(Sentry.captureRequestError).not.toHaveBeenCalled();
  });

  it("delegates a genuine unexpected error to Sentry's own captureRequestError, at the default error level", () => {
    const error = new Error("database connection reset");

    onRequestError(error, requestInfo, errorContext);

    expect(Sentry.captureRequestError).toHaveBeenCalledWith(error, requestInfo, errorContext);
    expect(Sentry.captureException).not.toHaveBeenCalled();
    const scope = (Sentry as unknown as { __scope: MockScope }).__scope;
    expect(scope.setLevel).not.toHaveBeenCalled();
  });
});
