import { NextResponse } from "next/server";

/** Liveness check for uptime monitoring and post-deploy smoke tests (08 §12, §13). */
export function GET() {
  return NextResponse.json({ status: "ok" });
}
