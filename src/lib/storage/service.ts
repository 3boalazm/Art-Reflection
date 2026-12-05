import { serverEnv } from "@/lib/env";

import { createR2Adapter } from "./adapters/r2";
import type { ReachabilityCheck, ReachabilityPort } from "./port";

export type StorageReadiness = ReachabilityCheck & { configured: boolean };

/**
 * Readiness check for the private R2 bucket signed URLs are served from.
 * R2 isn't wired into any route yet (uploads land with CAT-02+), so an
 * environment that hasn't set the R2 vars reports `configured: false` and
 * `ok: true` — there's nothing to fail, the same way `sentry.server.config`
 * no-ops when `SENTRY_DSN` is unset.
 */
export async function checkR2Reachable(adapter?: ReachabilityPort): Promise<StorageReadiness> {
  if (adapter) {
    const result = await adapter.checkReachable();
    return { ...result, configured: true };
  }

  if (!serverEnv.R2_ACCOUNT_ID || !serverEnv.R2_PRIVATE_BUCKET) {
    return { ok: true, configured: false, detail: "R2 not configured yet" };
  }

  const result = await createR2Adapter({
    accountId: serverEnv.R2_ACCOUNT_ID,
    bucket: serverEnv.R2_PRIVATE_BUCKET,
  }).checkReachable();
  return { ...result, configured: true };
}
