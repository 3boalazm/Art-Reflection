import config from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

import { hasValidCronSecret } from "@/lib/jobs/queries";
import { runDueJobs } from "@/lib/jobs/service";

/**
 * The "every minute" schedule (08 §5): runs due jobs now. Vercel Cron hits
 * this path on schedule (`vercel.json`'s `crons`), which also matches the
 * monitor Sentry checks into automatically — `next.config.ts`'s
 * `_experimental.vercelCronsMonitoring` reads that same `vercel.json` entry
 * and wraps this route's request span with a check-in keyed by path, with
 * no Sentry call needed in this file (verified in
 * `node_modules/@sentry/nextjs/build/esm/server/vercelCronsMonitoring.js`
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
