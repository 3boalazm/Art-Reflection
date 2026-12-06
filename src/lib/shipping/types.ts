import type { Bilingual } from "@/lib/types";

/** A delivery zone (06 §4 "Shipping zone"). Fees are per order, in piasters. */
export interface ShippingZone {
  code: string;
  name: Bilingual;
  feeMinor: number;
  largeItemSurchargeMinor: number;
  freeOverMinor: number | null;
  transitDays: { min: number; max: number };
  codAvailable: boolean;
}
