import { Writable } from "node:stream";

import { describe, expect, it } from "vitest";

import { createLogger } from "./logger";
import { runWithRequestId } from "./request-context";

function captureLines() {
  const lines: unknown[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      for (const line of chunk.toString().split("\n")) {
        if (line.trim().length > 0) {
          lines.push(JSON.parse(line));
        }
      }
      callback();
    },
  });
  return { lines, stream };
}

describe("logger", () => {
  it("writes ts/level/msg plus structured fields", () => {
    const { lines, stream } = captureLines();
    const logger = createLogger(stream, "info");

    logger.info({ route: "/api/health/ready", durationMs: 12 }, "ready check passed");

    const entry = (lines as Array<Record<string, unknown>>)[0]!;
    expect(entry.level).toBe("info");
    expect(entry.msg).toBe("ready check passed");
    expect(typeof entry.ts).toBe("string");
    expect(entry.route).toBe("/api/health/ready");
    expect(entry.durationMs).toBe(12);
    expect(entry.pid).toBeUndefined();
    expect(entry.hostname).toBeUndefined();
  });

  it("mixes in the request id from runWithRequestId", () => {
    const { lines, stream } = captureLines();
    const logger = createLogger(stream, "info");

    runWithRequestId("req-123", () => {
      logger.info("inside request");
    });
    logger.info("outside request");

    const [inside, outside] = lines as Array<Record<string, unknown>>;
    if (!inside || !outside) throw new Error("expected two log lines");
    expect(inside.requestId).toBe("req-123");
    expect(outside.requestId).toBeUndefined();
  });

  it("redacts never-log fields instead of printing their real value", () => {
    const { lines, stream } = captureLines();
    const logger = createLogger(stream, "info");

    logger.info(
      {
        password: "super-secret",
        otp: "123456",
        card: { cardNumber: "4111111111111111" },
        orderId: "ORD-1",
      },
      "checkout attempt",
    );

    const entry = (lines as Array<Record<string, unknown>>)[0]!;
    expect(entry.password).toBe("[REDACTED]");
    expect(entry.otp).toBe("[REDACTED]");
    expect(entry.card).toBe("[REDACTED]");
    expect(entry.orderId).toBe("ORD-1");
    expect(JSON.stringify(entry)).not.toContain("4111111111111111");
    expect(JSON.stringify(entry)).not.toContain("super-secret");
  });
});
