import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { hasValidCronSecret } from "@/lib/jobs/queries";
import { runDueJobs } from "@/lib/jobs/service";

/**
 * Runs due jobs now. 08 §5 specs an every-minute schedule, but this
 * project's real Vercel account is on the Hobby plan, which rejects any
 * cron more frequent than once a day (confirmed by a real failed
 * deployment: "Hobby accounts are limited to daily cron jobs... Upgrade to
 * the Pro plan to unlock all Cron Jobs features") — so `vercel.json`'s
 * `crons` entry runs this daily as a catch-up safety net, not the primary
 * delivery path. The primary path is `after()` inside `enqueueJob()`
 * (`src/lib/jobs/service.ts`), which runs the queue immediately on the
 * request that enqueued the job, every time, regardless of cron cadence.
 * Only a job whose `after()` run never completed (the function crashed, or
 * `waitUntil` deferred it) waits for this daily run. See ADR 0003's
 * "Verification — F-07" for the decision and how to restore every-minute
 * once the project is on Pro.
 *
 * `vercel.json`'s entry is also what the monitor Sentry checks into
 * automatically — `next.config.ts`'s `_experimental.vercelCronsMonitoring`
 * reads that same entry and wraps this route's request span with a
 * check-in keyed by path, with no Sentry call needed in this file (verified
 * in `node_modules/@sentry/nextjs/build/esm/server/vercelCronsMonitoring.js`
 * and `.../config/withSentryConfig/getFinalConfigObjectUtils.js`).
 *
 * Never returns error detail to the caller (same convention as every other
 * route in this codebase).
 */
export const maxDuration = 60;

// Vercel Cron Jobs send GET (unlike path-based schedules, which default to
// POST) — https://vercel.com/docs/cron-jobs/quickstart.
export async function GET(req: Request) {
  if (!hasValidCronSecret(req)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const payload = await getPayload({ config });

  try {
    const result = await runDueJobs(payload);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    payload.logger.error({ err: error, msg: "cron/jobs: runDueJobs threw" });
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
