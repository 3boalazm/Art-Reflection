import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

/**
 * Carries one request's id through whatever it calls, without threading a
 * parameter through every function (08 §12: every log line carries
 * `requestId`). `node:async_hooks` is a real Node runtime API — it keeps
 * working across `await`s on the same request, unlike a module-level
 * variable, which would leak between concurrent requests.
 */
const storage = new AsyncLocalStorage<string>();

/** Runs `fn` with `requestId` available to `getRequestId()` anywhere inside it. */
export function runWithRequestId<T>(requestId: string, fn: () => T): T {
  return storage.run(requestId, fn);
}

/** The current request's id, or `undefined` outside `runWithRequestId`. */
export function getRequestId(): string | undefined {
  return storage.getStore();
}

/** An inbound `x-request-id` header if present and non-empty, else a fresh one. */
export function resolveRequestId(headerValue: string | null | undefined): string {
  return headerValue && headerValue.length > 0 ? headerValue : randomUUID();
}
