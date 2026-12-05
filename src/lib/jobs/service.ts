import { after } from "next/server";
import type { JobsConfig, Payload, PayloadRequest, TaskConfig, TypedJobs } from "payload";

/**
 * Payload and Next.js imports are allowed here (not in the rest of
 * `src/lib/jobs/`) — `service.ts` is the exempt file per
 * `eslint.config.mjs`'s `no-restricted-imports` rule (08 §3).
 */

/**
 * `queue-self-check` is not a business feature — there is no real business
 * event to enqueue a job for yet (cart/checkout/orders don't exist; see
 * ADR 0003's "Verification — F-07" section). Payload only turns on the jobs
 * system — and the admin-visible `payload-jobs` collection — once at least
 * one task is registered
 * (`node_modules/payload/dist/config/sanitize.js`: `jobs.enabled` is
 * `Boolean(jobs.tasks?.length || jobs.workflows?.length)`). This task exists
 * solely so the real, shipped queue can be turned on and proven end to end
 * (transactional enqueue, rollback-leaves-no-row, retries/backoff, outcome
 * recording, admin visibility) by this story's own integration test, against
 * the actual `payload.config.ts` rather than a throwaway fixture config. No
 * production code path ever queues it. The first real business task
 * (CHK/ORD's order-confirmation email, etc.) is a second, ordinary entry in
 * this same `tasks` array — nothing about this task needs to change then.
 */
export const queueSelfCheckTask: TaskConfig<{
  input: { failTimesBeforeSucceeding?: number; probe: string };
  output: { echoedProbe: string };
}> = {
  slug: "queue-self-check",
  handler: async ({ input, job }) => {
    // `failTimesBeforeSucceeding` lets the integration test exercise real
    // bounded retries with backoff end to end. Reading `job.totalTried`
    // (attempts Payload has already made) instead of separate mutable
    // state keeps the handler itself idempotent.
    const required = input.failTimesBeforeSucceeding ?? 0;
    if ((job.totalTried ?? 0) < required) {
      throw new Error(`queue-self-check: forced failure (attempt ${(job.totalTried ?? 0) + 1} of ${required + 1})`);
    }
    return { output: { echoedProbe: input.probe } };
  },
  retries: {
    attempts: 3,
    backoff: { delay: 25, type: "fixed" },
  },
};

/**
 * Payload's default jobs collection ships with `admin: { hidden: true }`
 * (`node_modules/payload/dist/queues/config/collection.js`) — without this
 * override, failed jobs would exist but never appear in `/admin`'s nav,
 * which the story's own acceptance criteria require.
 */
export const jobsConfig: JobsConfig = {
  tasks: [queueSelfCheckTask],
  jobsCollectionOverrides: ({ defaultJobsCollection }) => ({
    ...defaultJobsCollection,
    admin: {
      ...defaultJobsCollection.admin,
      hidden: false,
    },
  }),
};

export type EnqueueJobArgs<TTask extends keyof TypedJobs["tasks"]> = {
  input: TypedJobs["tasks"][TTask]["input"];
  queue?: string;
  req: PayloadRequest;
  task: TTask;
  waitUntil?: Date;
};

/**
 * Enqueues one job. Pass the mutation's own `req` through (same pattern as
 * `src/lib/audit/service.ts`'s `recordAuditLog`) so the job row lands in the
 * same transaction as the state change it follows — a rolled-back
 * transaction leaves no `payload-jobs` row (08 §5, F-07's first acceptance
 * criterion).
 *
 * Also schedules an immediate queue run with Next's `after()` once the
 * response has been sent, so a caller's own job doesn't wait for the
 * every-minute cron (08 §5: "A request that queues a job also triggers a
 * run with `after()`"). `after()` throws a specific, documented error when
 * called outside an active request scope
 * (`node_modules/next/dist/server/after/after.js`) — a real condition, not
 * a caller bug, for a standalone script (e.g. a future `db:seed`-style
 * script) or this story's own integration test; only that one error is
 * swallowed, since there's no response to defer past and the caller is
 * expected to trigger a run itself (or rely on the every-minute cron).
 */
export async function enqueueJob<TTask extends keyof TypedJobs["tasks"]>({ input, queue, req, task, waitUntil }: EnqueueJobArgs<TTask>) {
  const job = await req.payload.jobs.queue<TTask>({
    input,
    overrideAccess: true,
    queue,
    req,
    // TypeScript can't collapse `payload.jobs.queue`'s own conditional
    // task-slug type from a still-generic `TTask`, even pinned above —
    // `EnqueueJobArgs<TTask>` already constrains `task` to a real task
    // slug, so this is a type-system limitation, not a loosened contract.
    task: task as never,
    waitUntil,
  });

  try {
    after(() => runDueJobs(req.payload));
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("`after` was called outside a request scope")) {
      throw error;
    }
  }

  return job;
}

export type RunDueJobsResult = {
  /** True if the 40-second claim budget was hit before the queue ran dry. */
  stoppedOnBudget: boolean;
  totalJobsRun: number;
};

/**
 * Runs due jobs now. Used by the every-minute cron route and by the
 * `after()` callback above.
 *
 * `payload.jobs.run()` claims and runs at most `limit` jobs per call (it
 * does not loop to drain the queue itself — confirmed by reading
 * `node_modules/payload/dist/queues/operations/runJobs/index.js`), so this
 * loops, reclaiming more work until the queue reports `noJobsRemaining` or
 * the 40-second claim budget (08 §5: "stops claiming jobs after 40 seconds")
 * is spent — leaving headroom inside the route's 60-second `maxDuration`
 * for the last batch's own tasks to finish.
 */
export async function runDueJobs(payload: Payload, claimBudgetMs = 40_000): Promise<RunDueJobsResult> {
  if (!payload.config.jobs?.enabled) {
    return { stoppedOnBudget: false, totalJobsRun: 0 };
  }

  const startedAt = Date.now();
  let totalJobsRun = 0;

  while (Date.now() - startedAt < claimBudgetMs) {
    const result = await payload.jobs.run({ limit: 25, overrideAccess: true });
    if ("noJobsRemaining" in result && result.noJobsRemaining) {
      return { stoppedOnBudget: false, totalJobsRun };
    }
    totalJobsRun += Object.keys(result.jobStatus ?? {}).length;
  }

  return { stoppedOnBudget: true, totalJobsRun };
}
