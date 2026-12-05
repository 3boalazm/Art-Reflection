import * as Sentry from "@sentry/nextjs";

/**
 * A business outcome that is expected to happen sometimes (a declined
 * card, a validation error) and must not page anyone the way a genuine
 * unexpected error does. Throw this (or call `reportExpectedOutcome`
 * directly) instead of a plain `Error` when that's the case; `onRequestError`
 * in `instrumentation.ts` checks for it and reports it at Sentry's
 * `"warning"` level instead of `"error"`.
 *
 * Verified against `@sentry/nextjs@11.23.0`'s actual exported API: there is
 * no built-in "expected error" concept, but `captureException`'s context
 * accepts a `level` (via `scope.setLevel`, since `level` and `mechanism`
 * can't be passed in the same call — `@sentry/core`'s own
 * `ExclusiveEventHintOrCaptureContext` type forbids it), and
 * `captureMessage`'s second argument accepts `{ level, extra }` directly.
 */
export class ExpectedOutcomeError extends Error {
  readonly context?: Record<string, unknown>;

  constructor(message: string, context?: Record<string, unknown>) {
    super(message);
    this.name = "ExpectedOutcomeError";
    this.context = context;
  }
}

export function isExpectedOutcomeError(error: unknown): error is ExpectedOutcomeError {
  return error instanceof ExpectedOutcomeError;
}

/** Reports an expected outcome that never threw (a declined payment, a rejected OTP) as a Sentry "warning". */
export function reportExpectedOutcome(message: string, context?: Record<string, unknown>): string {
  return Sentry.captureMessage(message, { level: "warning", extra: context });
}

/**
 * Reports a caught error to Sentry, at `"warning"` if it's an
 * `ExpectedOutcomeError`, at the default `"error"` otherwise. For a route
 * handler that catches its own errors and wants the same classification
 * `onRequestError` applies to an error Next.js catches for it.
 */
export function captureClassifiedException(error: unknown, extra?: Record<string, unknown>): string {
  if (isExpectedOutcomeError(error)) {
    let eventId = "";
    Sentry.withScope((scope) => {
      scope.setLevel("warning");
      scope.setExtras({ ...error.context, ...extra });
      eventId = Sentry.captureException(error, {
        mechanism: { handled: true, type: "expected-outcome" },
      });
    });
    return eventId;
  }
  return Sentry.captureException(error, { extra });
}
