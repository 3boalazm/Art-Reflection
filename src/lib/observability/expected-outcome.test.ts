import * as Sentry from "@sentry/nextjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { captureClassifiedException, ExpectedOutcomeError, reportExpectedOutcome } from "./expected-outcome";

type MockScope = { setLevel: ReturnType<typeof vi.fn>; setExtras: ReturnType<typeof vi.fn> };

vi.mock("@sentry/nextjs", () => {
  const scope: MockScope = { setLevel: vi.fn(), setExtras: vi.fn() };
  return {
    captureMessage: vi.fn(() => "message-event-id"),
    captureException: vi.fn(() => "exception-event-id"),
    withScope: vi.fn((fn: (scope: MockScope) => void) => fn(scope)),
    __scope: scope,
  };
});

describe("reportExpectedOutcome", () => {
  beforeEach(() => vi.clearAllMocks());

  it("captures a message at warning level, never as an exception", () => {
    reportExpectedOutcome("payment declined", { orderId: "ORD-1" });

    expect(Sentry.captureMessage).toHaveBeenCalledWith("payment declined", {
      level: "warning",
      extra: { orderId: "ORD-1" },
    });
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });
});

describe("captureClassifiedException", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reports an ExpectedOutcomeError at warning level via the scope, not the default error level", () => {
    const error = new ExpectedOutcomeError("card declined", { reason: "insufficient_funds" });

    captureClassifiedException(error);

    expect(Sentry.withScope).toHaveBeenCalledTimes(1);
    const scope = (Sentry as unknown as { __scope: MockScope }).__scope;
    expect(scope.setLevel).toHaveBeenCalledWith("warning");
    expect(scope.setExtras).toHaveBeenCalledWith({ reason: "insufficient_funds" });
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      mechanism: { handled: true, type: "expected-outcome" },
    });
  });

  it("reports a genuine unexpected error without touching the scope's level", () => {
    const error = new Error("database connection reset");

    captureClassifiedException(error);

    expect(Sentry.withScope).not.toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalledWith(error, { extra: undefined });
  });
});
