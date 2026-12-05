import type { ReachabilityCheck, ReachabilityPort } from "../port";

const REQUEST_TIMEOUT_MS = 2_000;

export type R2AdapterConfig = {
  accountId: string;
  bucket: string;
};

/**
 * An unauthenticated `HEAD` to R2's S3-compatible endpoint. This is a
 * reachability check, not an access check: Cloudflare answers a `HEAD`
 * with no SigV4 signature with `400`/`403`, never `2xx` — any HTTP
 * response at all (not a network error, not a `5xx`) proves DNS, TLS and
 * the edge are up, which is everything a liveness probe needs to know.
 * Verifying real object access needs a signed request, which belongs to
 * the upload/serving code (CAT-02+), not this health check.
 */
export function createR2Adapter(config: R2AdapterConfig): ReachabilityPort {
  return {
    async checkReachable(): Promise<ReachabilityCheck> {
      const url = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(url, { method: "HEAD", signal: controller.signal });
        if (response.status >= 500) {
          return { ok: false, detail: `r2 responded ${response.status}` };
        }
        return { ok: true };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : "unreachable" };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
