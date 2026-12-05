import { NextResponse } from "next/server";

import { checkDatabaseReachable } from "@/lib/health/queries";
import { logger } from "@/lib/observability/logger";
import { resolveRequestId, runWithRequestId } from "@/lib/observability/request-context";
import { checkR2Reachable } from "@/lib/storage/service";

/**
 * Readiness: "can this instance actually serve a request right now"
 * (08 §12, §13). Runs the two checks for real — a `SELECT 1` through the
 * live database pool, an unauthenticated `HEAD` to R2 — never a hard-coded
 * `ok`. Reports which check failed so an operator knows where to look,
 * never a stack trace or a connection string (CLAUDE.md: no secrets in
 * responses).
 */
export async function GET(request: Request) {
  const requestId = resolveRequestId(request.headers.get("x-request-id"));

  return runWithRequestId(requestId, async () => {
    const startedAt = Date.now();
    const [database, storage] = await Promise.all([checkDatabaseReachable(), checkR2Reachable()]);
    const durationMs = Date.now() - startedAt;

    const checks = { database, storage };
    const ok = database.ok && storage.ok;

    logger.info({ route: "/api/health/ready", durationMs, ok, checks }, ok ? "ready check passed" : "ready check failed");

    return NextResponse.json(
      {
        status: ok ? "ok" : "unavailable",
        checks: {
          database: { ok: database.ok },
          storage: { ok: storage.ok, configured: storage.configured },
        },
      },
      { status: ok ? 200 : 503 },
    );
  });
}
