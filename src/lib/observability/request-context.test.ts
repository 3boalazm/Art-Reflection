import { describe, expect, it } from "vitest";

import { getRequestId, resolveRequestId, runWithRequestId } from "./request-context";

describe("runWithRequestId / getRequestId", () => {
  it("exposes the id only inside the callback", () => {
    expect(getRequestId()).toBeUndefined();
    runWithRequestId("req-abc", () => {
      expect(getRequestId()).toBe("req-abc");
    });
    expect(getRequestId()).toBeUndefined();
  });

  it("survives an await inside the callback", async () => {
    await runWithRequestId("req-async", async () => {
      await Promise.resolve();
      expect(getRequestId()).toBe("req-async");
    });
  });

  it("keeps two concurrent requests' ids separate", async () => {
    const seen: string[] = [];
    await Promise.all([
      runWithRequestId("req-1", async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        seen.push(getRequestId() ?? "missing");
      }),
      runWithRequestId("req-2", async () => {
        seen.push(getRequestId() ?? "missing");
      }),
    ]);
    expect(seen.sort()).toEqual(["req-1", "req-2"]);
  });
});

describe("resolveRequestId", () => {
  it("keeps a non-empty inbound header", () => {
    expect(resolveRequestId("from-header")).toBe("from-header");
  });

  it("generates a fresh id when the header is missing or empty", () => {
    expect(resolveRequestId(null)).toMatch(/^[0-9a-f-]{36}$/);
    expect(resolveRequestId("")).toMatch(/^[0-9a-f-]{36}$/);
  });
});
