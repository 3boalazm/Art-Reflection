import type { ShippingZone } from "./types";

/**
 * The blueprint's placeholder delivery zones (06 §16). No courier contract
 * exists yet (Q7), so these fees are never shown or charged while the store
 * is in `preview` mode: a quote there carries `shippingMinor: null` and the
 * customer is told delivery is confirmed with the order. They are seeded so
 * the zone a governorate maps to is recorded on every order request.
 */
const zone = (
  code: string,
  en: string,
  ar: string,
  feeEgp: number,
  surchargeEgp: number,
  min: number,
  max: number,
  codAvailable: boolean,
): ShippingZone => ({
  code,
  name: { en, ar },
  feeMinor: feeEgp * 100,
  largeItemSurchargeMinor: surchargeEgp * 100,
  freeOverMinor: null,
  transitDays: { min, max },
  codAvailable,
});

export const seedShippingZones: ShippingZone[] = [
  zone("greater-cairo", "Greater Cairo", "القاهرة الكبرى", 120, 50, 1, 2, true),
  zone("alex-delta", "Alexandria and the Delta", "الإسكندرية والدلتا", 150, 75, 2, 3, true),
  zone("canal-sinai", "Canal and Sinai", "القناة وسيناء", 150, 75, 2, 4, true),
  zone("upper-egypt", "Upper Egypt", "الصعيد", 180, 100, 3, 5, true),
  zone("remote", "Remote areas", "مناطق بعيدة", 250, 150, 4, 7, false),
];
