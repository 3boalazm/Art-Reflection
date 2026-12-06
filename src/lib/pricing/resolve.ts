/**
 * Configuration math (06 §10) and unit prices (06 §4). Pure: every surface
 * that shows a size, a SKU or a price calls this, on the client for display
 * and on the server for truth, so it must give the same answer in both.
 */
import type { Rect } from "@/lib/types";

import type {
  ArtworkRef,
  Config,
  FrameProfile,
  MountOption,
  Orientation,
  ParcelClass,
  PartialConfig,
  PricedConfiguration,
  PriceResult,
  PrintSize,
  ReferenceData,
  ResolveError,
  ResolveResult,
} from "./types";

/** Largest outer edge each parcel class takes, in millimetres (06 §10 step 8). */
export const PARCEL_MAX_EDGE_MM: Record<ParcelClass, number> = { S: 470, M: 650, L: 900 };

const BPS = 10_000;

/**
 * `numerator / denominator` rounded to the nearest multiple of `step`, halves
 * up. Integers in, integer out: the quotient is taken by remainder, never by
 * a float division. For non-negative amounts.
 */
export function roundHalfUp(numerator: number, denominator: number, step: number): number {
  const unit = Math.max(1, step);
  const divisor = 2 * denominator * unit;
  const doubled = 2 * numerator + denominator * unit;
  return ((doubled - (doubled % divisor)) / divisor) * unit;
}

function fail(error: ResolveError): ResolveResult {
  return { ok: false, error };
}

/** Rects are oriented by the artwork: landscape swaps width and height. */
function orient(size: PrintSize, orientation: Orientation): Rect {
  return orientation === "portrait" ? { w: size.shortMm, h: size.longMm } : { w: size.longMm, h: size.shortMm };
}

function inset(rect: Rect, byMm: number): Rect {
  return { w: rect.w - 2 * byMm, h: rect.h - 2 * byMm };
}

function parcelClassFor(outer: Rect): ParcelClass | null {
  const edge = Math.max(outer.w, outer.h);
  if (edge <= PARCEL_MAX_EDGE_MM.S) return "S";
  if (edge <= PARCEL_MAX_EDGE_MM.M) return "M";
  if (edge <= PARCEL_MAX_EDGE_MM.L) return "L";
  return null;
}

/**
 * The one source of sizes and SKUs. An unknown code maps to the same error
 * as an unavailable one: either way the customer cannot have it.
 */
export function resolveConfiguration(artwork: ArtworkRef, config: Config, ref: ReferenceData): ResolveResult {
  const size = ref.sizes.find((candidate) => candidate.code === config.size);
  if (!size || !size.sellable || !artwork.availableSizes.includes(size.code)) {
    return fail("SIZE_NOT_AVAILABLE");
  }
  if (config.mount !== null && config.frame === null) {
    return fail("MOUNT_REQUIRES_FRAME");
  }

  let frame: FrameProfile | null = null;
  if (config.frame !== null) {
    frame = ref.frames.find((candidate) => candidate.code === config.frame) ?? null;
    if (!frame?.active) return fail("FRAME_INACTIVE");
  }

  let mount: MountOption | null = null;
  let mountBoard: PrintSize | null = null;
  if (config.mount !== null) {
    mount = ref.mounts.find((candidate) => candidate.code === config.mount) ?? null;
    if (!mount?.active) return fail("MOUNT_INACTIVE");
    // A size with no mounted frame size cannot take any mount.
    mountBoard = ref.sizes.find((candidate) => candidate.code === size.mountedFrameSizeCode) ?? null;
    if (!mountBoard) return fail("MOUNT_INACTIVE");
  }

  const { orientation } = artwork;
  const print = orient(size, orientation);
  const board = frame === null ? null : mountBoard ? orient(mountBoard, orientation) : print;
  const sight = frame !== null && board !== null ? inset(board, frame.rebateMm) : print;
  const window = mount !== null ? inset(print, mount.overlapMm) : sight;
  const outer = frame !== null ? inset(sight, -frame.faceWidthMm) : print;
  const mountBorder = mount !== null ? { x: (sight.w - window.w) / 2, y: (sight.h - window.h) / 2 } : null;

  const parcelClass = parcelClassFor(outer);
  if (parcelClass === null) return fail("OVERSIZE");

  return {
    ok: true,
    value: {
      sku: `AR-${artwork.code}-${size.code}-${frame?.skuCode ?? "NF"}-${mount?.skuCode ?? "NM"}`,
      config: { size: size.code, frame: frame?.code ?? null, mount: mount?.code ?? null },
      orientation,
      print,
      board,
      sight,
      window,
      outer,
      faceWidthMm: frame?.faceWidthMm ?? 0,
      depthMm: frame?.depthMm ?? 0,
      mountBorder,
      parcelClass,
    },
  };
}

/**
 * `round_half_up(basePriceMinor × tier.multiplierBps / 10000, roundingMinor)`.
 * It only looks the price up; whether the configuration can be built is
 * `resolveConfiguration`'s answer.
 */
export function priceConfiguration(artwork: ArtworkRef, config: Config, ref: ReferenceData): PriceResult {
  const rule = ref.priceRules.find(
    (candidate) =>
      candidate.active &&
      candidate.sizeCode === config.size &&
      candidate.frameCode === config.frame &&
      candidate.mountCode === config.mount,
  );
  if (!rule) return { ok: false, error: "NO_PRICE_RULE" };

  const tier = ref.tiers.find((candidate) => candidate.code === artwork.tierCode);
  if (!tier) return { ok: false, error: "UNKNOWN_TIER" };

  return { ok: true, unitPriceMinor: roundHalfUp(rule.basePriceMinor * tier.multiplierBps, BPS, ref.settings.roundingMinor) };
}

function activeFrames(ref: ReferenceData): FrameProfile[] {
  return ref.frames.filter((frame) => frame.active).sort((a, b) => a.order - b.order);
}

function activeMounts(ref: ReferenceData): MountOption[] {
  return ref.mounts.filter((mount) => mount.active);
}

function sellableSizes(artwork: ArtworkRef, ref: ReferenceData): PrintSize[] {
  return ref.sizes.filter((size) => size.sellable && artwork.availableSizes.includes(size.code));
}

/**
 * Every configuration of the artwork that resolves and has a price: each
 * size × {unframed, each active frame} × {no mount, each active mount when
 * framed}. Ordered by size, then frame `order`, then mount, as in the
 * reference data.
 */
export function listConfigurations(artwork: ArtworkRef, ref: ReferenceData): PricedConfiguration[] {
  const frames: (string | null)[] = [null, ...activeFrames(ref).map((frame) => frame.code)];
  const mounts: (string | null)[] = [null, ...activeMounts(ref).map((mount) => mount.code)];
  const result: PricedConfiguration[] = [];

  for (const size of sellableSizes(artwork, ref)) {
    for (const frame of frames) {
      for (const mount of frame === null ? [null] : mounts) {
        const config: Config = { size: size.code, frame, mount };
        const resolved = resolveConfiguration(artwork, config, ref);
        if (!resolved.ok) continue;
        const priced = priceConfiguration(artwork, config, ref);
        if (!priced.ok) continue;
        result.push({ config, resolved: resolved.value, unitPriceMinor: priced.unitPriceMinor });
      }
    }
  }
  return result;
}

/** The cheapest sellable configuration (the first one on a tie), or null when there is none. */
export function cheapestConfiguration(artwork: ArtworkRef, ref: ReferenceData): PricedConfiguration | null {
  let cheapest: PricedConfiguration | null = null;
  for (const candidate of listConfigurations(artwork, ref)) {
    if (cheapest === null || candidate.unitPriceMinor < cheapest.unitPriceMinor) cheapest = candidate;
  }
  return cheapest;
}

/** The "from" price for cards and listings: the cheapest sellable configuration's price, or null. */
export function fromPriceMinor(artwork: ArtworkRef, ref: ReferenceData): number | null {
  return cheapestConfiguration(artwork, ref)?.unitPriceMinor ?? null;
}

// URLs are typed and shared by people, so codes match without regard to case.
function canonicalCode<T extends { code: string }>(items: readonly T[], code: string | null | undefined): string | undefined {
  if (typeof code !== "string") return undefined;
  const wanted = code.trim().toLowerCase();
  return items.find((item) => item.code.toLowerCase() === wanted)?.code;
}

function sameConfig(a: Config, b: Config): boolean {
  return a.size === b.size && a.frame === b.frame && a.mount === b.mount;
}

/**
 * Turns whatever a URL held into a configuration the artwork can be sold in.
 * Each field is kept when valid and otherwise falls back: an unknown or
 * inactive code, or a size the artwork doesn't offer, takes the fallback's
 * value; a mount without a frame is dropped. `undefined` means "not given"
 * (use the fallback), `null` means "explicitly none".
 *
 * When the artwork has nothing sellable at all the fallback is returned
 * unchanged, and `resolveConfiguration` reports why.
 */
export function normalizeConfig(artwork: ArtworkRef, partial: PartialConfig, fallback: Config, ref: ReferenceData): Config {
  const sellable = listConfigurations(artwork, ref);
  const frames = activeFrames(ref);
  const mounts = activeMounts(ref);

  const size = canonicalCode(sellableSizes(artwork, ref), partial.size) ?? fallback.size;
  const frame = partial.frame === null ? null : (canonicalCode(frames, partial.frame) ?? canonicalCode(frames, fallback.frame) ?? null);
  const mount =
    frame === null || partial.mount === null
      ? null
      : (canonicalCode(mounts, partial.mount) ?? canonicalCode(mounts, fallback.mount) ?? null);

  // The fields can each be valid and still not combine (no price rule, or
  // too large to ship), so the closest sellable candidate wins.
  const candidates: Config[] = [{ size, frame, mount }, { size, frame, mount: null }, fallback];
  for (const candidate of candidates) {
    const match = sellable.find((entry) => sameConfig(entry.config, candidate));
    if (match) return match.config;
  }
  return sellable[0]?.config ?? fallback;
}
