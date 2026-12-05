import { NextResponse } from "next/server";

/**
 * Liveness: "is the process up and able to answer at all" (08 §12, §13).
 * Deliberately checks nothing external — a dependency outage must not make
 * the platform decide this instance itself is dead and restart it. That's
 * `/api/health/ready`'s job.
 */
export function GET() {
  return NextResponse.json({ status: "ok" });
}
