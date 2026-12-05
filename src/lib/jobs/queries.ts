import "server-only";

import { serverEnv } from "@/lib/env";

/**
 * Payload/env imports are allowed here — `queries.ts` is the exempt file
 * per `eslint.config.mjs`'s `no-restricted-imports` rule (08 §3).
 */

/**
 * Checks the `Authorization: Bearer <CRON_SECRET>` header Vercel Cron sends
 * (08 §5: "`/api/cron/*` require[s] the `CRON_SECRET` bearer token"). Shared
 * by every route under `/api/cron/*`, this story's and any later one's.
 */
export function hasValidCronSecret(req: Request): boolean {
  const header = req.headers.get("authorization");
  if (!header) {
    return false;
  }
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token === serverEnv.CRON_SECRET;
}
