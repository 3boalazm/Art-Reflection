export type ReachabilityCheck = {
  ok: boolean;
  detail?: string;
};

/** A provider a readiness check can ask "are you reachable right now?" (08 §12). */
export interface ReachabilityPort {
  checkReachable(): Promise<ReachabilityCheck>;
}
