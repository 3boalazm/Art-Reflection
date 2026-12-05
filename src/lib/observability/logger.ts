import pino from "pino";

import { getRequestId } from "./request-context";

/**
 * One JSON line per log entry, shaped to 08 §12: `ts`, `level`, `msg`, plus
 * whatever structured fields the call site passes (`route`, `orderId`,
 * `customerId`, `durationMs`...). `requestId` is mixed in automatically from
 * `runWithRequestId`'s context, so call sites never have to pass it by hand.
 *
 * `redact` is pino's own feature (not string-matching after the fact): it
 * removes a path from the serialized line before it's written, so a field
 * named one of these can never reach stdout even if a caller passes it by
 * mistake (CLAUDE.md: never log tokens, OTPs, receipts, card data, full
 * addresses, or auth/payment request bodies).
 */
const NEVER_LOG_PATHS = [
  "token",
  "accessToken",
  "refreshToken",
  "otp",
  "password",
  "secret",
  "receipt",
  "card",
  "cardNumber",
  "cvv",
  "address",
  "authorization",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
  "*.otp",
  "*.password",
  "*.secret",
  "*.receipt",
  "*.card",
  "*.cardNumber",
  "*.cvv",
  "*.address",
  "*.authorization",
];

/**
 * Exported so the test can point it at an in-memory stream and force a
 * level past the test environment's default "silent"; call sites use
 * `logger` below.
 */
export function createLogger(destination?: pino.DestinationStream, level?: pino.LevelWithSilent): pino.Logger {
  const options: pino.LoggerOptions = {
    level: level ?? (process.env.NODE_ENV === "test" ? "silent" : "info"),
    base: null,
    timestamp: () => `,"ts":"${new Date().toISOString()}"`,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    mixin() {
      const requestId = getRequestId();
      return requestId ? { requestId } : {};
    },
    redact: {
      paths: NEVER_LOG_PATHS,
      censor: "[REDACTED]",
    },
  };
  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();
