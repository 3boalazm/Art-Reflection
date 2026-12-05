import type { ReachabilityCheck, ReachabilityPort } from "../port";

/** For tests: a `ReachabilityPort` that returns whatever result you give it, with no network call. */
export function createFakeReachabilityAdapter(result: ReachabilityCheck = { ok: true }): ReachabilityPort {
  return {
    checkReachable: async () => result,
  };
}
