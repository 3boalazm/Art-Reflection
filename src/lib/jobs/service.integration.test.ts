import config from "@payload-config";
import { createLocalReq, getPayload } from "payload";
import type { Payload } from "payload";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { enqueueJob, runDueJobs } from "./service";

/**
 * Exercises the real, shipped jobs system end to end (08 §5, F-07's
 * acceptance criteria) against a real Postgres database — run with
 * `pnpm test:integration`, never against the shared development database.
 * CI provides a disposable `postgres:16` service container and runs
 * `payload migrate` first (see `.github/workflows/ci.yml`).
 */

let payload: Payload;

beforeAll(async () => {
  payload = await getPayload({ config });
});

async function beginTransaction(): Promise<number | string> {
  const transactionID = await payload.db.beginTransaction();
  if (transactionID === null) {
    throw new Error("Postgres adapter did not return a transaction id");
  }
  return transactionID;
}

afterAll(async () => {
  await payload?.destroy();
});

describe("enqueueJob + runDueJobs (payload-jobs, real Postgres)", () => {
  it("leaves no payload-jobs row when the enqueueing transaction rolls back", async () => {
    const req = await createLocalReq({}, payload);
    req.transactionID = await beginTransaction();

    const job = await enqueueJob({
      input: { probe: "rollback-case" },
      req,
      task: "queue-self-check",
    });

    await payload.db.rollbackTransaction(req.transactionID!);

    const found = await payload.findByID({
      id: job.id,
      collection: "payload-jobs",
      overrideAccess: true,
      req: await createLocalReq({}, payload),
    }).catch(() => null);

    expect(found).toBeNull();
  });

  it("runs a job once the enqueueing transaction commits", async () => {
    const req = await createLocalReq({}, payload);
    req.transactionID = await beginTransaction();

    const job = await enqueueJob({
      input: { probe: "commit-case" },
      req,
      task: "queue-self-check",
    });

    await payload.db.commitTransaction(req.transactionID!);

    const result = await payload.jobs.run({
      limit: 25,
      overrideAccess: true,
      req: await createLocalReq({}, payload),
    });
    expect(result.jobStatus?.[String(job.id)]?.status).toBe("success");

    // Payload's own default (`deleteJobOnComplete: true`, verified in
    // `node_modules/payload/dist/config/defaults.js`) removes a job row the
    // moment it completes successfully — only a failed job stays queryable,
    // which is exactly 08 §5's "failed jobs are visible in the admin"
    // criterion. The row being gone now is that behavior working, not a bug;
    // `jobStatus` above (read in the same call that ran the job) is the
    // real-time proof instead of a second, now-impossible lookup by ID.
    await expect(
      payload.findByID({
        id: job.id,
        collection: "payload-jobs",
        overrideAccess: true,
        req: await createLocalReq({}, payload),
      }),
    ).rejects.toThrow();
  });

  it("retries a failing task with backoff, bounded, and records the outcome", async () => {
    const req = await createLocalReq({}, payload);
    const job = await payload.jobs.queue({
      input: { failTimesBeforeSucceeding: 2, probe: "retry-case" },
      overrideAccess: true,
      req,
      task: "queue-self-check",
    });

    // Three attempts needed (fails twice, succeeds on the third) — run the
    // queue until it reports the job done or the attempt budget is spent.
    // `queue-self-check`'s fixed 25ms backoff sets the retried job's
    // `waitUntil` to now + 25ms; `runJobs`'s own claim query excludes any
    // job whose `waitUntil` hasn't passed yet (verified in
    // `node_modules/payload/dist/queues/operations/runJobs/index.js`), so
    // each retry needs a real wait past that window, not just another call.
    //
    // Calls `payload.jobs.run` directly (not the `runDueJobs` wrapper) to
    // read each attempt's real outcome from `jobStatus`, since the job row
    // itself is deleted the instant it succeeds (`deleteJobOnComplete:
    // true`, Payload's default — see the note in the test above) and a
    // `findByID` taken after that would throw `NotFound` instead of
    // reporting the outcome.
    const statuses: string[] = [];
    for (let attempt = 0; attempt < 5 && !statuses.includes("success"); attempt += 1) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const result = await payload.jobs.run({
        limit: 25,
        overrideAccess: true,
        req: await createLocalReq({}, payload),
      });
      const status = result.jobStatus?.[String(job.id)]?.status;
      if (status) {
        statuses.push(status);
      }
    }

    expect(statuses.filter((status) => status === "error").length).toBeGreaterThanOrEqual(2);
    expect(statuses.at(-1)).toBe("success");
  });

  it("permanently fails after exhausting the configured retry attempts", async () => {
    const req = await createLocalReq({}, payload);
    const job = await payload.jobs.queue({
      // queue-self-check's own `retries.attempts` is 3 — ask for more
      // failures than that so it exhausts its bound and gives up.
      input: { failTimesBeforeSucceeding: 10, probe: "exhausted-case" },
      overrideAccess: true,
      req,
      task: "queue-self-check",
    });

    for (let attempt = 0; attempt < 6; attempt += 1) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      await runDueJobs(payload);
      const current = await payload.findByID({
        id: job.id,
        collection: "payload-jobs",
        overrideAccess: true,
      });
      if (current.hasError) {
        break;
      }
    }

    const finished = await payload.findByID({
      id: job.id,
      collection: "payload-jobs",
      overrideAccess: true,
    });

    // hasError: true is exactly what makes a failed job visible in the
    // admin — 06/08 §5's "Failed jobs are visible in the admin" criterion —
    // and `hasError: true` jobs are excluded from `runDueJobs`'s claim
    // query, so this also proves retries are bounded, not infinite.
    expect(finished.hasError).toBe(true);
    expect(finished.completedAt).toBeFalsy();
  });
});
