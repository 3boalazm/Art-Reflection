import "server-only";

import config from "@payload-config";
import { getPayload } from "payload";

import type { ReachabilityCheck } from "@/lib/storage/port";

/**
 * `payload.db.pool` is the real `pg.Pool` the Postgres adapter connects
 * with (verified in `@payloadcms/db-postgres`'s `DatabaseAdapter` type —
 * `pool: Pool`, not something Payload-specific), so `SELECT 1` through it
 * is a genuine round trip to the database, not a faked check.
 */
export async function checkDatabaseReachable(): Promise<ReachabilityCheck> {
  try {
    const payload = await getPayload({ config });
    const pool = (payload.db as unknown as { pool: { query: (sql: string) => Promise<unknown> } }).pool;
    await pool.query("SELECT 1");
    return { ok: true };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "unreachable" };
  }
}
