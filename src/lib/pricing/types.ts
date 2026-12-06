/**
 * Types for configuration math and pricing (06 §4, §10, §11). Lengths are
 * integer millimetres (`*Mm`), money is integer piasters (`*Minor`),
 * percentages are basis points (`*Bps`).
 */
import type { Bilingual, Rect } from "@/lib/types";

export type Orientation = "portrait" | "landscape";

export type ParcelClass = "S" | "M" | "L";

// ---- Reference data (06 §4) ----

export interface PrintSize {
  code: string;
  shortMm: number;
  longMm: number;
  /** The frame size a mounted print of this size goes into. Null: it cannot take a mount. */
  mountedFrameSizeCode: string | null;
  sellable: boolean;
}

export interface FrameProfile {
  code: string;
  skuCode: string;
  name: Bilingual;
  faceWidthMm: number;
  /** The lip that covers the board's edge. */
  rebateMm: number;
  depthMm: number;
  swatchHex: string;
  active: boolean;
  order: number;
}

export interface MountOption {
  code: string;
  skuCode: string;
  name: Bilingual;
  hex: string;
  /** The window is this much smaller than the print on every side. */
  overlapMm: number;
  active: boolean;
}

export interface PricingTier {
  code: string;
  multiplierBps: number;
}

export interface PriceRule {
  sizeCode: string;
  /** Null = unframed print. */
  frameCode: string | null;
  /** Null = no mount. */
  mountCode: string | null;
  basePriceMinor: number;
  active: boolean;
}

export interface WallBundleRule {
  name: string;
  minFramedPieces: number;
  discountBps: number;
  active: boolean;
  /** ISO timestamps. Null = open-ended on that side. */
  startsAt: string | null;
  endsAt: string | null;
}

export interface PricingSettings {
  /** Unit prices round to this step (1000 = EGP 10). */
  roundingMinor: number;
  /** Discounts round to this step (100 = whole pounds). */
  discountRoundingMinor: number;
  currency: "EGP";
}

export interface ReferenceData {
  sizes: PrintSize[];
  frames: FrameProfile[];
  mounts: MountOption[];
  tiers: PricingTier[];
  priceRules: PriceRule[];
  bundleRules: WallBundleRule[];
  settings: PricingSettings;
}

// ---- Configuration (06 §10) ----

export interface Config {
  size: string;
  /** Null = unframed. */
  frame: string | null;
  /** Null = no mount. A mount needs a frame. */
  mount: string | null;
}

/** What a URL or a form may hold: any field can be missing or wrong. `undefined` = not given, `null` = explicitly none. */
export interface PartialConfig {
  size?: string | null;
  frame?: string | null;
  mount?: string | null;
}

export interface ArtworkRef {
  /** The catalogue code that goes into the SKU, e.g. `0142`. */
  code: string;
  orientation: Orientation;
  availableSizes: string[];
  tierCode: string;
}

export interface ResolvedConfiguration {
  /** e.g. `AR-0142-A3-OAK-MW`. */
  sku: string;
  config: Config;
  orientation: Orientation;
  /** The printed sheet. */
  print: Rect;
  /** What the frame holds: the print, or the mount board. Null when unframed. */
  board: Rect | null;
  /** Visible inside the frame (the print when unframed). */
  sight: Rect;
  /** Visible artwork. */
  window: Rect;
  /** Final framed size. */
  outer: Rect;
  /** 0 when unframed. */
  faceWidthMm: number;
  /** 0 when unframed. */
  depthMm: number;
  /** Visible mount on each side, in millimetres (may end in .5). Null without a mount. */
  mountBorder: { x: number; y: number } | null;
  parcelClass: ParcelClass;
}

export type ResolveError = "SIZE_NOT_AVAILABLE" | "MOUNT_REQUIRES_FRAME" | "FRAME_INACTIVE" | "MOUNT_INACTIVE" | "OVERSIZE";

export type ResolveResult = { ok: true; value: ResolvedConfiguration } | { ok: false; error: ResolveError };

export type PriceError = "NO_PRICE_RULE" | "UNKNOWN_TIER";

export type PriceResult = { ok: true; unitPriceMinor: number } | { ok: false; error: PriceError };

/** One sellable configuration of an artwork: it resolves and it has a price. */
export interface PricedConfiguration {
  config: Config;
  resolved: ResolvedConfiguration;
  unitPriceMinor: number;
}

// ---- Cart pricing (06 §11) ----

export interface CartLineInput {
  id: string;
  artwork: ArtworkRef;
  config: Config;
  quantity: number;
  /** The wall group this line belongs to. Null = a single piece. */
  groupId: string | null;
}

export interface CartGroupInput {
  id: string;
}

/** The delivery zone's fees (06 §4 "Shipping zone"). */
export interface ShippingInput {
  feeMinor: number;
  /** Added once when any piece ships as parcel class L. */
  largeItemSurchargeMinor: number;
  /** Free delivery from this amount, measured after discounts. Null = never free. */
  freeOverMinor: number | null;
}

export interface PriceCartInput {
  lines: CartLineInput[];
  groups: CartGroupInput[];
  ref: ReferenceData;
  /** Null = no governorate yet: delivery is "calculated at checkout". */
  shipping: ShippingInput | null;
  /** ISO timestamp, for bundle-rule start and end. Passed in so the function stays pure. */
  now: string;
}

export type QuoteLineError = ResolveError | PriceError | "INVALID_QUANTITY";

interface QuoteLineBase {
  id: string;
  quantity: number;
  /** The group the line was priced in. Null when ungrouped or when its `groupId` names no known group. */
  groupId: string | null;
  unitPriceMinor: number;
  /** `unitPriceMinor × quantity`. */
  lineSubtotalMinor: number;
  /** This line's share of its group's wall discount. */
  wallDiscountMinor: number;
  /** `lineSubtotalMinor − wallDiscountMinor`. */
  lineTotalMinor: number;
}

export interface QuoteLineOk extends QuoteLineBase {
  ok: true;
  sku: string;
  resolved: ResolvedConfiguration;
}

/** A line that cannot be sold as configured. Its amounts are 0 and it is left out of every sum. */
export interface QuoteLineFailed extends QuoteLineBase {
  ok: false;
  error: QuoteLineError;
  /** Present when the configuration resolved but could not be priced. */
  sku: string | null;
  resolved: ResolvedConfiguration | null;
  unitPriceMinor: 0;
  lineSubtotalMinor: 0;
  wallDiscountMinor: 0;
  lineTotalMinor: 0;
}

export type QuoteLine = QuoteLineOk | QuoteLineFailed;

export interface QuoteNextTier {
  minFramedPieces: number;
  discountBps: number;
  /** Framed pieces still to add to reach it. */
  piecesNeeded: number;
}

export interface QuoteGroup {
  id: string;
  /** Framed pieces × quantity. Unframed prints count toward the subtotal, not the tier. */
  framedPieces: number;
  subtotalMinor: number;
  /** 0 when no bundle rule applies. */
  discountBps: number;
  discountMinor: number;
  /** The next better bundle rule, for the nudge. Null when the group already has the best one. */
  nextTier: QuoteNextTier | null;
}

export interface Parcels {
  /** Parcels of each class. */
  S: number;
  M: number;
  L: number;
  /** All parcels: `S + M + L`. */
  count: number;
  /** Pieces of each class that went into them. */
  pieces: { S: number; M: number; L: number };
}

export interface Quote {
  lines: QuoteLine[];
  groups: QuoteGroup[];
  /** Before discounts. */
  subtotalMinor: number;
  wallDiscountMinor: number;
  /** Always 0 for now: promo codes are not implemented yet. */
  promoDiscountMinor: number;
  /** Null = calculated at checkout. */
  shippingMinor: number | null;
  /** Always 0 for now (the seed has no COD fee). */
  codFeeMinor: number;
  /** Always 0 for now (tax mode is open question Q13). */
  taxMinor: number;
  /** `subtotal − wallDiscount − promoDiscount + shipping + codFee + tax`, with a null shipping counted as 0. */
  totalMinor: number;
  parcels: Parcels;
  /** True when any line is `ok: false`. */
  hasErrors: boolean;
}
