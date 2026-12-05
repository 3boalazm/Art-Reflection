import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/health/queries", () => ({
  checkDatabaseReachable: vi.fn(),
}));
vi.mock("@/lib/storage/service", () => ({
  checkR2Reachable: vi.fn(),
}));

import { checkDatabaseReachable } from "@/lib/health/queries";
import { checkR2Reachable } from "@/lib/storage/service";

import { GET } from "./route";

function request() {
  return new Request("http://localhost/api/health/ready");
}

describe("GET /api/health/ready", () => {
  it("returns 200 and ok when every check passes", async () => {
    vi.mocked(checkDatabaseReachable).mockResolvedValue({ ok: true });
    vi.mocked(checkR2Reachable).mockResolvedValue({ ok: true, configured: false });

    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      status: "ok",
      checks: {
        database: { ok: true },
        storage: { ok: true, configured: false },
      },
    });
  });

  it("returns 503 and names the failing check, without leaking its detail", async () => {
    vi.mocked(checkDatabaseReachable).mockResolvedValue({ ok: false, detail: "password authentication failed for user \"app\"" });
    vi.mocked(checkR2Reachable).mockResolvedValue({ ok: true, configured: true });

    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.status).toBe("unavailable");
    expect(body.checks.database).toEqual({ ok: false });
    expect(JSON.stringify(body)).not.toContain("password authentication failed");
  });
});
