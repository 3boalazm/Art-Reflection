/**
 * What the unlock action tells the form. `NO_MATCH` is the one answer for a
 * wrong number and for a request that doesn't exist, so the form can't be
 * used to find out which request numbers are real.
 */
export type UnlockState =
  | { status: "idle" }
  | { status: "error"; code: "INVALID_PHONE" | "NO_MATCH" | "TRY_LATER" };

export const UNLOCK_IDLE: UnlockState = { status: "idle" };
