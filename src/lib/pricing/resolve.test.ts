import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { formatDimensions, formatMoney } from "@/lib/format";

import {
  cheapestConfiguration,
  fromPriceMinor,
  listConfigurations,
  normalizeConfig,
  priceConfiguration,
  resolveConfiguration,
  roundHalfUp,
} from "./resolve";
import { seedReferenceData as seed } from "./seed-reference";
import type { ArtworkRef, Config, Orientation, ReferenceData, ResolvedConfiguration } from "./types";

const ALL_SIZES = ["A4", "A3", "A2"];
const FRAMES = ["BLACK", "WHITE", "OAK", "WALNUT"];
const MOUNTS = ["WHITE", "CREAM"];

function artwork(overrides: Partial<ArtworkRef> = {}): ArtworkRef {
  return { code: "0142", orientation: "portrait", availableSizes: ALL_SIZES, tierCode: "standard", ...overrides };
}

function resolved(art: ArtworkRef, config: Config, ref: ReferenceData = seed): ResolvedConfiguration {
  const result = resolveConfiguration(art, config, ref);
  if (!result.ok) throw new Error(`expected ${JSON.stringify(config)} to resolve, got ${result.error}`);
  return result.value;
}

function errorOf(art: ArtworkRef, config: Config, ref: ReferenceData = seed): string | null {
  const result = resolveConfiguration(art, config, ref);
  return result.ok ? null : result.error;
}

function priceOf(art: ArtworkRef, config: Config, ref: ReferenceData = seed): number {
  const result = priceConfiguration(art, config, ref);
  if (!result.ok) throw new Error(`expected ${JSON.stringify(config)} to have a price, got ${result.error}`);
  return result.unitPriceMinor;
}

/** A copy of the seed with some of it replaced, so the seed itself is never mutated. */
function withRef(change: (ref: ReferenceData) => void): ReferenceData {
  const copy = structuredClone(seed);
  change(copy);
  return copy;
}

describe("resolveConfiguration: the 0142 worked example (06 §10)", () => {
  const value = resolved(artwork(), { size: "A3", frame: "OAK", mount: "WHITE" });

  it("resolves every field of A3 + OAK + WHITE mount, portrait", () => {
    expect(value).toEqual({
      sku: "AR-0142-A3-OAK-MW",
      config: { size: "A3", frame: "OAK", mount: "WHITE" },
      orientation: "portrait",
      print: { w: 297, h: 420 },
      board: { w: 420, h: 594 },
      sight: { w: 410, h: 584 },
      window: { w: 289, h: 412 },
      outer: { w: 460, h: 634 },
      faceWidthMm: 25,
      depthMm: 30,
      mountBorder: { x: 60.5, y: 86 },
      parcelClass: "M",
    } satisfies ResolvedConfiguration);
  });

  it('reads as "Final framed size 46 × 63.4 cm"', () => {
    expect(formatDimensions(value.outer.w, value.outer.h, "en")).toBe("46 × 63.4 cm");
    expect(formatDimensions(value.outer.w, value.outer.h, "ar")).toBe("46 × 63.4 سم");
  });

  it("costs EGP 1,900 on the standard tier", () => {
    const price = priceOf(artwork(), value.config);
    expect(price).toBe(190000);
    expect(formatMoney(price, "en")).toBe("EGP 1,900");
  });
});

describe("resolveConfiguration: every size with the seed profiles (06 §10)", () => {
  type Row = {
    name: string;
    size: string;
    framed: boolean;
    mounted: boolean;
    board: [number, number] | null;
    outer: [number, number];
    finalSize: string;
    parcel: "S" | "M" | "L";
  };

  const rows: Row[] = [
    { name: "A4 unframed", size: "A4", framed: false, mounted: false, board: null, outer: [210, 297], finalSize: "21 × 29.7 cm", parcel: "S" },
    { name: "A4 framed", size: "A4", framed: true, mounted: false, board: [210, 297], outer: [250, 337], finalSize: "25 × 33.7 cm", parcel: "S" },
    { name: "A4 framed + mount", size: "A4", framed: true, mounted: true, board: [297, 420], outer: [337, 460], finalSize: "33.7 × 46 cm", parcel: "S" },
    { name: "A3 unframed", size: "A3", framed: false, mounted: false, board: null, outer: [297, 420], finalSize: "29.7 × 42 cm", parcel: "S" },
    { name: "A3 framed", size: "A3", framed: true, mounted: false, board: [297, 420], outer: [337, 460], finalSize: "33.7 × 46 cm", parcel: "S" },
    { name: "A3 framed + mount", size: "A3", framed: true, mounted: true, board: [420, 594], outer: [460, 634], finalSize: "46 × 63.4 cm", parcel: "M" },
    { name: "A2 unframed", size: "A2", framed: false, mounted: false, board: null, outer: [420, 594], finalSize: "42 × 59.4 cm", parcel: "M" },
    { name: "A2 framed", size: "A2", framed: true, mounted: false, board: [420, 594], outer: [460, 634], finalSize: "46 × 63.4 cm", parcel: "M" },
    { name: "A2 framed + mount", size: "A2", framed: true, mounted: true, board: [594, 841], outer: [634, 881], finalSize: "63.4 × 88.1 cm", parcel: "L" },
  ];

  const orientations: Orientation[] = ["portrait", "landscape"];
  const cases = rows.flatMap((row) => orientations.map((orientation) => ({ ...row, orientation })));

  it.each(cases)("$name, $orientation", ({ size, framed, mounted, board, outer, finalSize, parcel, orientation }) => {
    const portrait = orientation === "portrait";
    const rect = ([short, long]: [number, number]) => (portrait ? { w: short, h: long } : { w: long, h: short });
    // All four seed profiles share one geometry, as do both mounts.
    const frames = framed ? FRAMES : [null];
    const mounts = mounted ? MOUNTS : [null];

    for (const frame of frames) {
      for (const mount of mounts) {
        const value = resolved(artwork({ orientation }), { size, frame, mount });
        expect(value.orientation).toBe(orientation);
        expect(value.board).toEqual(board === null ? null : rect(board));
        expect(value.outer).toEqual(rect(outer));
        expect(value.parcelClass).toBe(parcel);
        expect(value.faceWidthMm).toBe(framed ? 25 : 0);
        expect(value.depthMm).toBe(framed ? 30 : 0);
        expect(value.mountBorder === null).toBe(!mounted);
        if (portrait) {
          expect(formatDimensions(value.outer.w, value.outer.h, "en")).toBe(finalSize);
        }
      }
    }
  });

  it("swaps every rect for landscape, including the mount border", () => {
    const portrait = resolved(artwork(), { size: "A3", frame: "OAK", mount: "WHITE" });
    const landscape = resolved(artwork({ orientation: "landscape" }), { size: "A3", frame: "OAK", mount: "WHITE" });
    for (const key of ["print", "board", "sight", "window", "outer"] as const) {
      expect(landscape[key]).toEqual({ w: portrait[key]?.h, h: portrait[key]?.w });
    }
    expect(landscape.mountBorder).toEqual({ x: 86, y: 60.5 });
    expect(landscape.parcelClass).toBe(portrait.parcelClass);
    expect(landscape.sku).toBe(portrait.sku);
  });
});

describe("resolveConfiguration: steps", () => {
  it("unframed: no board, and sight, window and outer are the print", () => {
    const value = resolved(artwork(), { size: "A3", frame: null, mount: null });
    expect(value.board).toBeNull();
    expect(value.sight).toEqual(value.print);
    expect(value.window).toEqual(value.print);
    expect(value.outer).toEqual(value.print);
    expect(value.mountBorder).toBeNull();
    expect(value.sku).toBe("AR-0142-A3-NF-NM");
  });

  it("framed without a mount: the board is the print and the window is the sight", () => {
    const value = resolved(artwork(), { size: "A3", frame: "BLACK", mount: null });
    expect(value.board).toEqual({ w: 297, h: 420 });
    expect(value.sight).toEqual({ w: 287, h: 410 });
    expect(value.window).toEqual(value.sight);
    expect(value.outer).toEqual({ w: 337, h: 460 });
    expect(value.mountBorder).toBeNull();
    expect(value.sku).toBe("AR-0142-A3-BLK-NM");
  });

  it("builds the SKU from the artwork code and the SKU codes", () => {
    expect(resolved(artwork({ code: "0007" }), { size: "A4", frame: "WALNUT", mount: "CREAM" }).sku).toBe("AR-0007-A4-WAL-MC");
    expect(resolved(artwork({ code: "0007" }), { size: "A2", frame: "WHITE", mount: "WHITE" }).sku).toBe("AR-0007-A2-WHT-MW");
  });

  it("reads the geometry from the profile and the mount, never from constants", () => {
    const ref = withRef((copy) => {
      copy.frames.push({ ...copy.frames[0]!, code: "SLIM", skuCode: "SLM", faceWidthMm: 12, rebateMm: 3, depthMm: 18, order: 5 });
      copy.mounts.push({ ...copy.mounts[0]!, code: "WIDE", skuCode: "MX", overlapMm: 6 });
    });
    const value = resolved(artwork(), { size: "A4", frame: "SLIM", mount: "WIDE" }, ref);
    expect(value.board).toEqual({ w: 297, h: 420 });
    expect(value.sight).toEqual({ w: 291, h: 414 });
    expect(value.window).toEqual({ w: 198, h: 285 });
    expect(value.outer).toEqual({ w: 315, h: 438 });
    expect(value.mountBorder).toEqual({ x: 46.5, y: 64.5 });
    expect(value.faceWidthMm).toBe(12);
    expect(value.depthMm).toBe(18);
    expect(value.sku).toBe("AR-0142-A4-SLM-MX");
  });

  it("classes the parcel by the largest outer edge: S ≤ 470, M ≤ 650, L ≤ 900", () => {
    const withLongEdge = (longMm: number) =>
      withRef((copy) => {
        copy.sizes.push({ code: "X", shortMm: 100, longMm, mountedFrameSizeCode: null, sellable: true });
      });
    const art = artwork({ availableSizes: ["X"] });
    const config: Config = { size: "X", frame: null, mount: null };
    expect(resolved(art, config, withLongEdge(470)).parcelClass).toBe("S");
    expect(resolved(art, config, withLongEdge(471)).parcelClass).toBe("M");
    expect(resolved(art, config, withLongEdge(650)).parcelClass).toBe("M");
    expect(resolved(art, config, withLongEdge(651)).parcelClass).toBe("L");
    expect(resolved(art, config, withLongEdge(900)).parcelClass).toBe("L");
    expect(errorOf(art, config, withLongEdge(901))).toBe("OVERSIZE");
    // The class follows the largest edge in landscape too.
    expect(resolved({ ...art, orientation: "landscape" }, config, withLongEdge(651)).parcelClass).toBe("L");
  });
});

describe("resolveConfiguration: errors", () => {
  it("SIZE_NOT_AVAILABLE: an unknown size", () => {
    expect(errorOf(artwork({ availableSizes: ["A5"] }), { size: "A5", frame: null, mount: null })).toBe("SIZE_NOT_AVAILABLE");
  });

  it("SIZE_NOT_AVAILABLE: a size the artwork doesn't offer", () => {
    expect(errorOf(artwork({ availableSizes: ["A4", "A3"] }), { size: "A2", frame: null, mount: null })).toBe("SIZE_NOT_AVAILABLE");
  });

  it("SIZE_NOT_AVAILABLE: A1 is a frame size only, even when an artwork lists it", () => {
    expect(errorOf(artwork({ availableSizes: ["A1"] }), { size: "A1", frame: null, mount: null })).toBe("SIZE_NOT_AVAILABLE");
  });

  it("MOUNT_REQUIRES_FRAME: a mount without a frame", () => {
    expect(errorOf(artwork(), { size: "A3", frame: null, mount: "WHITE" })).toBe("MOUNT_REQUIRES_FRAME");
  });

  it("FRAME_INACTIVE: an inactive or unknown frame", () => {
    const ref = withRef((copy) => {
      copy.frames[2]!.active = false;
    });
    expect(errorOf(artwork(), { size: "A3", frame: "OAK", mount: null }, ref)).toBe("FRAME_INACTIVE");
    expect(errorOf(artwork(), { size: "A3", frame: "GOLD", mount: null })).toBe("FRAME_INACTIVE");
  });

  it("MOUNT_INACTIVE: an inactive or unknown mount", () => {
    const ref = withRef((copy) => {
      copy.mounts[1]!.active = false;
    });
    expect(errorOf(artwork(), { size: "A3", frame: "OAK", mount: "CREAM" }, ref)).toBe("MOUNT_INACTIVE");
    expect(errorOf(artwork(), { size: "A3", frame: "OAK", mount: "PINK" })).toBe("MOUNT_INACTIVE");
  });

  it("MOUNT_INACTIVE: a size with no mounted frame size cannot take a mount", () => {
    const ref = withRef((copy) => {
      copy.sizes[2]!.mountedFrameSizeCode = null;
    });
    expect(errorOf(artwork(), { size: "A2", frame: "OAK", mount: "WHITE" }, ref)).toBe("MOUNT_INACTIVE");
    expect(errorOf(artwork(), { size: "A2", frame: "OAK", mount: null }, ref)).toBeNull();
  });

  it("OVERSIZE: an outer edge over 900 mm", () => {
    const ref = withRef((copy) => {
      copy.frames.push({ ...copy.frames[0]!, code: "DEEP", skuCode: "DEP", faceWidthMm: 40, order: 5 });
    });
    // A2 mounted: sight 584 × 831, outer 664 × 911.
    expect(errorOf(artwork(), { size: "A2", frame: "DEEP", mount: "WHITE" }, ref)).toBe("OVERSIZE");
    expect(errorOf(artwork(), { size: "A2", frame: "BLACK", mount: "WHITE" }, ref)).toBeNull();
  });

  it("reports the size before the mount, and the missing frame before an unknown mount", () => {
    expect(errorOf(artwork({ availableSizes: ["A4"] }), { size: "A2", frame: null, mount: "WHITE" })).toBe("SIZE_NOT_AVAILABLE");
    expect(errorOf(artwork(), { size: "A3", frame: null, mount: "PINK" })).toBe("MOUNT_REQUIRES_FRAME");
    expect(errorOf(artwork(), { size: "A3", frame: "GOLD", mount: "PINK" })).toBe("FRAME_INACTIVE");
  });
});

describe("priceConfiguration", () => {
  // 06 §16, in EGP: unframed | Black/White | Black/White + mount | Oak/Walnut | Oak/Walnut + mount.
  const matrix: Record<string, [number, number, number, number, number]> = {
    A4: [350, 950, 1250, 1150, 1500],
    A3: [550, 1300, 1650, 1550, 1900],
    A2: [850, 1900, 2600, 2300, 3100],
  };

  const expected = Object.entries(matrix).flatMap(([size, [unframed, blackWhite, blackWhiteMounted, oakWalnut, oakWalnutMounted]]) => [
    { size, frame: null, mount: null, egp: unframed },
    ...["BLACK", "WHITE"].flatMap((frame) => [
      { size, frame, mount: null, egp: blackWhite },
      ...MOUNTS.map((mount) => ({ size, frame, mount, egp: blackWhiteMounted })),
    ]),
    ...["OAK", "WALNUT"].flatMap((frame) => [
      { size, frame, mount: null, egp: oakWalnut },
      ...MOUNTS.map((mount) => ({ size, frame, mount, egp: oakWalnutMounted })),
    ]),
  ]);

  it("covers the full seed matrix: 3 sizes × 13 configurations", () => {
    expect(expected).toHaveLength(39);
    expect(seed.priceRules).toHaveLength(39);
    const keys = new Set(seed.priceRules.map((rule) => `${rule.sizeCode}|${rule.frameCode}|${rule.mountCode}`));
    expect(keys.size).toBe(39);
    expect(seed.priceRules.every((rule) => rule.active && rule.sizeCode !== "A1" && rule.basePriceMinor > 0)).toBe(true);
  });

  it.each(expected)("standard tier: $size · $frame · $mount = EGP $egp", ({ size, frame, mount, egp }) => {
    expect(priceOf(artwork(), { size, frame, mount })).toBe(egp * 100);
  });

  it.each(expected)("signature and limited tiers: $size · $frame · $mount", ({ size, frame, mount, egp }) => {
    const config = { size, frame, mount };
    const signature = priceOf(artwork({ tierCode: "signature" }), config);
    const limited = priceOf(artwork({ tierCode: "limited" }), config);
    // × 1.2 and × 1.5, rounded half up to EGP 10. EGP amounts keep the check in small exact integers.
    expect(signature).toBe(Math.floor((egp * 12 + 50) / 100) * 1000);
    expect(limited).toBe(Math.floor((egp * 15 + 50) / 100) * 1000);
    expect(signature % 1000).toBe(0);
    expect(limited % 1000).toBe(0);
  });

  it("applies the tier multiplier and rounds half up to EGP 10", () => {
    const oakMounted: Config = { size: "A3", frame: "OAK", mount: "WHITE" };
    expect(priceOf(artwork({ tierCode: "signature" }), oakMounted)).toBe(228000);
    expect(priceOf(artwork({ tierCode: "limited" }), oakMounted)).toBe(285000);
    // 350 × 1.5 = 525 and 850 × 1.5 = 1,275: the halves go up.
    expect(priceOf(artwork({ tierCode: "limited" }), { size: "A4", frame: null, mount: null })).toBe(53000);
    expect(priceOf(artwork({ tierCode: "limited" }), { size: "A2", frame: null, mount: null })).toBe(128000);
    expect(priceOf(artwork({ tierCode: "limited" }), { size: "A4", frame: "BLACK", mount: null })).toBe(143000);
  });

  it("rounds down below the half and follows the configured step", () => {
    const ref = withRef((copy) => {
      copy.tiers.push({ code: "low", multiplierBps: 10_400 }, { code: "high", multiplierBps: 10_600 });
    });
    const unframedA4: Config = { size: "A4", frame: null, mount: null };
    // 350 × 1.04 = 364 → 360; 350 × 1.06 = 371 → 370.
    expect(priceOf(artwork({ tierCode: "low" }), unframedA4, ref)).toBe(36000);
    expect(priceOf(artwork({ tierCode: "high" }), unframedA4, ref)).toBe(37000);

    const toThePiaster = withRef((copy) => {
      copy.settings.roundingMinor = 1;
      copy.tiers.push({ code: "odd", multiplierBps: 10_333 });
    });
    // 35,000 × 1.0333 = 36,165.5 → 36,166.
    expect(priceOf(artwork({ tierCode: "odd" }), unframedA4, toThePiaster)).toBe(36166);
  });

  it("NO_PRICE_RULE: no rule, or only an inactive one", () => {
    expect(priceConfiguration(artwork(), { size: "A1", frame: null, mount: null }, seed)).toEqual({ ok: false, error: "NO_PRICE_RULE" });
    expect(priceConfiguration(artwork(), { size: "A3", frame: "GOLD", mount: null }, seed)).toEqual({ ok: false, error: "NO_PRICE_RULE" });
    const ref = withRef((copy) => {
      for (const rule of copy.priceRules) {
        if (rule.sizeCode === "A3" && rule.frameCode === "OAK" && rule.mountCode === null) rule.active = false;
      }
    });
    expect(priceConfiguration(artwork(), { size: "A3", frame: "OAK", mount: null }, ref)).toEqual({ ok: false, error: "NO_PRICE_RULE" });
    expect(priceConfiguration(artwork(), { size: "A3", frame: "OAK", mount: "WHITE" }, ref).ok).toBe(true);
  });

  it("UNKNOWN_TIER: the artwork's tier is not in the reference data", () => {
    expect(priceConfiguration(artwork({ tierCode: "gold" }), { size: "A3", frame: null, mount: null }, seed)).toEqual({
      ok: false,
      error: "UNKNOWN_TIER",
    });
  });
});

describe("roundHalfUp", () => {
  it("rounds to the nearest step, halves up", () => {
    expect(roundHalfUp(12_499, 1, 1000)).toBe(12_000);
    expect(roundHalfUp(12_500, 1, 1000)).toBe(13_000);
    expect(roundHalfUp(12_501, 1, 1000)).toBe(13_000);
    expect(roundHalfUp(0, 1, 1000)).toBe(0);
    expect(roundHalfUp(499, 1, 1000)).toBe(0);
    expect(roundHalfUp(570_000 * 500, 10_000, 100)).toBe(28_500);
    expect(roundHalfUp(305_000 * 500, 10_000, 100)).toBe(15_300);
    expect(roundHalfUp(7, 2, 1)).toBe(4);
    expect(roundHalfUp(5, 2, 1)).toBe(3);
  });

  it("treats a step below 1 as 1 instead of dividing by zero", () => {
    expect(roundHalfUp(7, 2, 0)).toBe(4);
  });

  it("is always a multiple of the step and within half a step of the exact value", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100_000_000 }),
        fc.integer({ min: 0, max: 20_000 }),
        fc.constantFrom(1, 5, 100, 1000, 5000),
        (base, bps, step) => {
          const result = roundHalfUp(base * bps, 10_000, step);
          expect(Number.isInteger(result)).toBe(true);
          expect(result % step).toBe(0);
          // Compared in integers: |result × 10000 − base × bps| ≤ step × 5000, the half going up.
          const scaledError = result * 10_000 - base * bps;
          expect(scaledError).toBeLessThanOrEqual(step * 5000);
          expect(scaledError).toBeGreaterThan(-step * 5000);
        },
      ),
    );
  });
});

describe("listConfigurations", () => {
  it("lists every size × {unframed, each frame} × {no mount, each mount when framed}", () => {
    const all = listConfigurations(artwork(), seed);
    expect(all).toHaveLength(39);
    expect(all[0]?.config).toEqual({ size: "A4", frame: null, mount: null });
    expect(all[1]?.config).toEqual({ size: "A4", frame: "BLACK", mount: null });
    expect(all[2]?.config).toEqual({ size: "A4", frame: "BLACK", mount: "WHITE" });
    expect(all[3]?.config).toEqual({ size: "A4", frame: "BLACK", mount: "CREAM" });
    expect(all[13]?.config).toEqual({ size: "A3", frame: null, mount: null });
    expect(new Set(all.map((entry) => entry.resolved.sku)).size).toBe(39);
  });

  it("gives each entry its resolved configuration and its price", () => {
    const art = artwork({ tierCode: "signature", orientation: "landscape" });
    for (const entry of listConfigurations(art, seed)) {
      expect(entry.resolved).toEqual(resolved(art, entry.config));
      expect(entry.unitPriceMinor).toBe(priceOf(art, entry.config));
      expect(entry.resolved.config).toEqual(entry.config);
    }
  });

  it("keeps only the artwork's sizes, in reference order", () => {
    const some = listConfigurations(artwork({ availableSizes: ["A2", "A4", "A1", "A9"] }), seed);
    expect(some).toHaveLength(26);
    expect([...new Set(some.map((entry) => entry.config.size))]).toEqual(["A4", "A2"]);
  });

  it("leaves out inactive frames and mounts, unpriced configurations and oversize ones", () => {
    const ref = withRef((copy) => {
      copy.frames[0]!.active = false; // BLACK
      copy.mounts[1]!.active = false; // CREAM
      copy.frames.push({ ...copy.frames[1]!, code: "GOLD", skuCode: "GLD", order: 0 }); // no price rules
      for (const rule of copy.priceRules) {
        if (rule.sizeCode === "A2" && rule.frameCode === null) rule.active = false;
      }
    });
    const list = listConfigurations(artwork(), ref);
    expect(list.some((entry) => entry.config.frame === "BLACK")).toBe(false);
    expect(list.some((entry) => entry.config.frame === "GOLD")).toBe(false);
    expect(list.some((entry) => entry.config.mount === "CREAM")).toBe(false);
    expect(list.some((entry) => entry.config.size === "A2" && entry.config.frame === null)).toBe(false);
    // 3 sizes × (unframed + 3 frames × {no mount, WHITE}) − the unpriced A2 print.
    expect(list).toHaveLength(3 * 7 - 1);
  });

  it("orders frames by their `order` field", () => {
    const ref = withRef((copy) => {
      copy.frames.find((frame) => frame.code === "WALNUT")!.order = 0;
    });
    const frames = [...new Set(listConfigurations(artwork({ availableSizes: ["A4"] }), ref).map((entry) => entry.config.frame))];
    expect(frames).toEqual([null, "WALNUT", "BLACK", "WHITE", "OAK"]);
  });

  it("is empty for an artwork with nothing sellable, or an unknown tier", () => {
    expect(listConfigurations(artwork({ availableSizes: [] }), seed)).toEqual([]);
    expect(listConfigurations(artwork({ tierCode: "gold" }), seed)).toEqual([]);
  });
});

describe("fromPriceMinor and cheapestConfiguration", () => {
  it("is the cheapest sellable configuration", () => {
    expect(fromPriceMinor(artwork(), seed)).toBe(35000);
    expect(cheapestConfiguration(artwork(), seed)?.config).toEqual({ size: "A4", frame: null, mount: null });
    expect(fromPriceMinor(artwork({ availableSizes: ["A2"] }), seed)).toBe(85000);
    expect(fromPriceMinor(artwork({ tierCode: "signature" }), seed)).toBe(42000);
    expect(fromPriceMinor(artwork({ tierCode: "limited", availableSizes: ["A3", "A2"] }), seed)).toBe(83000);
  });

  it("skips what cannot be sold", () => {
    const ref = withRef((copy) => {
      for (const rule of copy.priceRules) {
        if (rule.frameCode === null) rule.active = false;
      }
    });
    expect(fromPriceMinor(artwork(), ref)).toBe(95000);
    expect(cheapestConfiguration(artwork(), ref)?.config).toEqual({ size: "A4", frame: "BLACK", mount: null });
  });

  it("is null when nothing is sellable", () => {
    expect(fromPriceMinor(artwork({ availableSizes: [] }), seed)).toBeNull();
    expect(cheapestConfiguration(artwork({ availableSizes: ["A1"] }), seed)).toBeNull();
    expect(fromPriceMinor(artwork({ tierCode: "gold" }), seed)).toBeNull();
  });
});

describe("normalizeConfig", () => {
  const fallback: Config = { size: "A3", frame: "OAK", mount: "WHITE" };

  it("keeps a valid configuration as given", () => {
    expect(normalizeConfig(artwork(), { size: "A2", frame: "BLACK", mount: "CREAM" }, fallback, seed)).toEqual({
      size: "A2",
      frame: "BLACK",
      mount: "CREAM",
    });
  });

  it("uses the fallback for whatever is not given", () => {
    expect(normalizeConfig(artwork(), {}, fallback, seed)).toEqual(fallback);
    expect(normalizeConfig(artwork(), { size: "A4" }, fallback, seed)).toEqual({ size: "A4", frame: "OAK", mount: "WHITE" });
    expect(normalizeConfig(artwork(), { frame: "WALNUT" }, fallback, seed)).toEqual({ size: "A3", frame: "WALNUT", mount: "WHITE" });
  });

  it("falls back field by field on unknown codes", () => {
    expect(normalizeConfig(artwork(), { size: "A9", frame: "GOLD", mount: "PINK" }, fallback, seed)).toEqual(fallback);
    expect(normalizeConfig(artwork(), { size: "A2", frame: "GOLD", mount: "CREAM" }, fallback, seed)).toEqual({
      size: "A2",
      frame: "OAK",
      mount: "CREAM",
    });
    expect(normalizeConfig(artwork(), { size: "<script>", frame: "", mount: " " }, fallback, seed)).toEqual(fallback);
  });

  it("falls back on a size the artwork doesn't offer, and on A1", () => {
    const art = artwork({ availableSizes: ["A4", "A3"] });
    expect(normalizeConfig(art, { size: "A2", frame: "BLACK" }, fallback, seed)).toEqual({ size: "A3", frame: "BLACK", mount: "WHITE" });
    expect(normalizeConfig(artwork(), { size: "A1" }, fallback, seed)).toEqual(fallback);
  });

  it("drops a mount that has no frame", () => {
    expect(normalizeConfig(artwork(), { size: "A3", frame: null, mount: "WHITE" }, fallback, seed)).toEqual({
      size: "A3",
      frame: null,
      mount: null,
    });
    const unframedFallback: Config = { size: "A3", frame: null, mount: null };
    expect(normalizeConfig(artwork(), { mount: "WHITE" }, unframedFallback, seed)).toEqual(unframedFallback);
  });

  it("treats null as an explicit 'none'", () => {
    expect(normalizeConfig(artwork(), { frame: null }, fallback, seed)).toEqual({ size: "A3", frame: null, mount: null });
    expect(normalizeConfig(artwork(), { mount: null }, fallback, seed)).toEqual({ size: "A3", frame: "OAK", mount: null });
  });

  it("matches codes without regard to case and returns the canonical code", () => {
    expect(normalizeConfig(artwork(), { size: "a2", frame: "walnut", mount: " Cream " }, fallback, seed)).toEqual({
      size: "A2",
      frame: "WALNUT",
      mount: "CREAM",
    });
  });

  it("falls back on inactive frames and mounts", () => {
    const ref = withRef((copy) => {
      copy.frames[0]!.active = false; // BLACK
      copy.mounts[1]!.active = false; // CREAM
    });
    expect(normalizeConfig(artwork(), { size: "A2", frame: "BLACK", mount: "CREAM" }, fallback, ref)).toEqual({
      size: "A2",
      frame: "OAK",
      mount: "WHITE",
    });
  });

  it("drops the mount when the combination cannot be sold, before giving up on the choice", () => {
    const ref = withRef((copy) => {
      for (const rule of copy.priceRules) {
        if (rule.sizeCode === "A2" && rule.mountCode !== null) rule.active = false;
      }
    });
    expect(normalizeConfig(artwork(), { size: "A2", frame: "BLACK", mount: "WHITE" }, fallback, ref)).toEqual({
      size: "A2",
      frame: "BLACK",
      mount: null,
    });
  });

  it("repairs an invalid fallback with the first sellable configuration", () => {
    const badFallback: Config = { size: "A2", frame: null, mount: "WHITE" };
    expect(normalizeConfig(artwork({ availableSizes: ["A4"] }), { frame: "GOLD" }, badFallback, seed)).toEqual({
      size: "A4",
      frame: null,
      mount: null,
    });
  });

  it("returns the fallback unchanged when the artwork has nothing sellable", () => {
    expect(normalizeConfig(artwork({ availableSizes: [] }), { size: "A3" }, fallback, seed)).toEqual(fallback);
  });

  it("always returns a sellable configuration when the artwork has one", () => {
    const code = fc.option(fc.constantFrom("A4", "A3", "A2", "A1", "a3", "OAK", "oak", "BLACK", "WHITE", "CREAM", "GOLD", "", "x"), {
      nil: undefined,
    });
    const nullable = fc.oneof(code, fc.constant(null));
    fc.assert(
      fc.property(
        fc.subarray(ALL_SIZES, { minLength: 1 }),
        fc.constantFrom<Orientation>("portrait", "landscape"),
        fc.record({ size: nullable, frame: nullable, mount: nullable }),
        fc.record({ size: fc.constantFrom("A4", "A3", "A2", "A9"), frame: fc.constantFrom(null, "OAK", "GOLD"), mount: fc.constantFrom(null, "WHITE", "PINK") }),
        (availableSizes, orientation, partial, anyFallback) => {
          const art = artwork({ availableSizes, orientation });
          const config = normalizeConfig(art, partial, anyFallback, seed);
          expect(resolveConfiguration(art, config, seed).ok).toBe(true);
          expect(priceConfiguration(art, config, seed).ok).toBe(true);
        },
      ),
    );
  });
});

describe("seedReferenceData", () => {
  it("holds the blueprint's placeholders (06 §4, §16)", () => {
    expect(seed.sizes.map((size) => [size.code, size.shortMm, size.longMm, size.mountedFrameSizeCode, size.sellable])).toEqual([
      ["A4", 210, 297, "A3", true],
      ["A3", 297, 420, "A2", true],
      ["A2", 420, 594, "A1", true],
      ["A1", 594, 841, null, false],
    ]);
    expect(seed.frames.map((frame) => [frame.code, frame.skuCode, frame.name.en, frame.name.ar, frame.swatchHex])).toEqual([
      ["BLACK", "BLK", "Black", "أسود", "#1A1A1A"],
      ["WHITE", "WHT", "White", "أبيض", "#F4F4F2"],
      ["OAK", "OAK", "Oak", "بلوط", "#C49A6C"],
      ["WALNUT", "WAL", "Walnut", "جوز", "#5B3B28"],
    ]);
    expect(seed.frames.every((frame) => frame.faceWidthMm === 25 && frame.rebateMm === 5 && frame.depthMm === 30 && frame.active)).toBe(true);
    expect(seed.mounts.map((mount) => [mount.code, mount.skuCode, mount.name.en, mount.name.ar, mount.hex, mount.overlapMm])).toEqual([
      ["WHITE", "MW", "White", "أبيض", "#FAFAF7", 4],
      ["CREAM", "MC", "Cream", "كريمي", "#EFE7D6", 4],
    ]);
    expect(seed.tiers).toEqual([
      { code: "standard", multiplierBps: 10000 },
      { code: "signature", multiplierBps: 12000 },
      { code: "limited", multiplierBps: 15000 },
    ]);
    expect(seed.bundleRules.map((rule) => [rule.minFramedPieces, rule.discountBps, rule.active])).toEqual([
      [3, 500, true],
      [5, 800, true],
      [7, 1000, true],
    ]);
    expect(seed.settings).toEqual({ roundingMinor: 1000, discountRoundingMinor: 100, currency: "EGP" });
  });
});
