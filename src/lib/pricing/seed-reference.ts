/**
 * The blueprint's development placeholders (06 §4, §16), so the team can
 * build and test end to end. Every number here must be replaced before
 * launch by the answers to open questions Q4 (sizes, frame profiles, mounts)
 * and Q5 (the real price matrix and tiers). Production reads this data from
 * the database, never from this file.
 */
import type { FrameProfile, MountOption, PriceRule, PrintSize, ReferenceData } from "./types";

const egp = (pounds: number): number => pounds * 100;

const sizes: PrintSize[] = [
  { code: "A4", shortMm: 210, longMm: 297, mountedFrameSizeCode: "A3", sellable: true },
  { code: "A3", shortMm: 297, longMm: 420, mountedFrameSizeCode: "A2", sellable: true },
  { code: "A2", shortMm: 420, longMm: 594, mountedFrameSizeCode: "A1", sellable: true },
  // Not sold in P1: only the frame size for mounted A2 prints.
  { code: "A1", shortMm: 594, longMm: 841, mountedFrameSizeCode: null, sellable: false },
];

// All four profiles share one geometry, so changing the frame never changes the final size.
const profile = { faceWidthMm: 25, rebateMm: 5, depthMm: 30, active: true };

const frames: FrameProfile[] = [
  { code: "BLACK", skuCode: "BLK", name: { en: "Black", ar: "أسود" }, swatchHex: "#1A1A1A", order: 1, ...profile },
  { code: "WHITE", skuCode: "WHT", name: { en: "White", ar: "أبيض" }, swatchHex: "#F4F4F2", order: 2, ...profile },
  { code: "OAK", skuCode: "OAK", name: { en: "Oak", ar: "بلوط" }, swatchHex: "#C49A6C", order: 3, ...profile },
  { code: "WALNUT", skuCode: "WAL", name: { en: "Walnut", ar: "جوز" }, swatchHex: "#5B3B28", order: 4, ...profile },
];

const mounts: MountOption[] = [
  { code: "WHITE", skuCode: "MW", name: { en: "White", ar: "أبيض" }, hex: "#FAFAF7", overlapMm: 4, active: true },
  { code: "CREAM", skuCode: "MC", name: { en: "Cream", ar: "كريمي" }, hex: "#EFE7D6", overlapMm: 4, active: true },
];

/**
 * Price matrix, standard tier, in EGP (06 §16). Black and White share a
 * price, as do Oak and Walnut, and both mount colors.
 */
const matrix = [
  { size: "A4", unframed: 350, blackWhite: 950, blackWhiteMounted: 1250, oakWalnut: 1150, oakWalnutMounted: 1500 },
  { size: "A3", unframed: 550, blackWhite: 1300, blackWhiteMounted: 1650, oakWalnut: 1550, oakWalnutMounted: 1900 },
  { size: "A2", unframed: 850, blackWhite: 1900, blackWhiteMounted: 2600, oakWalnut: 2300, oakWalnutMounted: 3100 },
] as const;

const BLACK_WHITE = ["BLACK", "WHITE"] as const;
const OAK_WALNUT = ["OAK", "WALNUT"] as const;

const priceRules: PriceRule[] = matrix.flatMap((row) => {
  const rule = (frameCode: string | null, mountCode: string | null, pounds: number): PriceRule => ({
    sizeCode: row.size,
    frameCode,
    mountCode,
    basePriceMinor: egp(pounds),
    active: true,
  });
  const framed = (frameCode: string, plain: number, mounted: number): PriceRule[] => [
    rule(frameCode, null, plain),
    ...mounts.map((mount) => rule(frameCode, mount.code, mounted)),
  ];
  return [
    rule(null, null, row.unframed),
    ...BLACK_WHITE.flatMap((frame) => framed(frame, row.blackWhite, row.blackWhiteMounted)),
    ...OAK_WALNUT.flatMap((frame) => framed(frame, row.oakWalnut, row.oakWalnutMounted)),
  ];
});

export const seedReferenceData: ReferenceData = {
  sizes,
  frames,
  mounts,
  tiers: [
    { code: "standard", multiplierBps: 10_000 },
    { code: "signature", multiplierBps: 12_000 },
    { code: "limited", multiplierBps: 15_000 },
  ],
  priceRules,
  bundleRules: [
    { name: "3+ framed pieces", minFramedPieces: 3, discountBps: 500, active: true, startsAt: null, endsAt: null },
    { name: "5+ framed pieces", minFramedPieces: 5, discountBps: 800, active: true, startsAt: null, endsAt: null },
    { name: "7+ framed pieces", minFramedPieces: 7, discountBps: 1000, active: true, startsAt: null, endsAt: null },
  ],
  // Unit prices round to EGP 10, discounts to whole pounds (06 §15 `pricing-settings`).
  settings: { roundingMinor: 1000, discountRoundingMinor: 100, currency: "EGP" },
};
