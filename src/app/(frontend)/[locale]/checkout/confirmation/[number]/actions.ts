"use server";

import { headers } from "next/headers";
import { z } from "zod";

import { redirect } from "@/i18n/navigation";
import { normalizeEgyptMobile } from "@/lib/checkout/phone";
import { unlockOrderWithPhone } from "@/lib/orders/service";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit/presets";
import { checkRateLimit } from "@/lib/rate-limit/service";

import type { UnlockState } from "./unlock-state";

const UnlockSchema = z.object({
  number: z.string().regex(/^\d{1,12}$/),
  phone: z.string().min(1).max(32),
  locale: z.enum(["en", "ar"]),
});

const NO_MATCH: UnlockState = { status: "error", code: "NO_MATCH" };
const TRY_LATER: UnlockState = { status: "error", code: "TRY_LATER" };

/**
 * Opens a request page with the mobile number on the request. Nothing here
 * is logged: the input is a phone number. Both track-order limits apply
 * before the order is looked at, and they fail closed (08 §9).
 */
export async function unlockOrder(_previous: UnlockState, formData: FormData): Promise<UnlockState> {
  const parsed = UnlockSchema.safeParse({
    number: formData.get("number"),
    phone: formData.get("phone"),
    locale: formData.get("locale"),
  });
  if (!parsed.success) {
    const phoneOnly = parsed.error.issues.every((issue) => issue.path[0] === "phone");
    return phoneOnly ? { status: "error", code: "INVALID_PHONE" } : NO_MATCH;
  }
  const { phone, locale } = parsed.data;
  // One canonical form, so leading zeros can't open a fresh per-order allowance.
  const number = Number(parsed.data.number);

  // A number that isn't an Egyptian mobile can't be on any request: say so without touching the order.
  if (!normalizeEgyptMobile(phone)) {
    return { status: "error", code: "INVALID_PHONE" };
  }

  let unlocked: boolean;
  try {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const [perIp, perOrder] = await Promise.all([
      checkRateLimit(RATE_LIMIT_PRESETS.trackOrderPerIp, ip),
      checkRateLimit(RATE_LIMIT_PRESETS.trackOrderPerOrder, String(number)),
    ]);
    if (!perIp.allowed || !perOrder.allowed) {
      return TRY_LATER;
    }
    unlocked = await unlockOrderWithPhone(number, phone);
  } catch {
    return TRY_LATER;
  }

  if (!unlocked) {
    return NO_MATCH;
  }
  // Outside the `try`: a redirect is delivered by throwing.
  return redirect({ href: `/checkout/confirmation/${number}`, locale });
}
