import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { allocateProportionally, estimateParcels, priceCart } from "./cart";
import { seedReferenceData as seed } from "./seed-reference";
import type {
  ArtworkRef,
  CartLineInput,
  Config,
  PriceCartInput,
  Quote,
  QuoteLine,
  ReferenceData,
  ShippingInput,
  WallBundleRule,
} from "./types";

const NOW = "2026-12-06T10:00:00Z";

// 06 §16 "Shipping zones", in piasters.
const GREATER_CAIRO: ShippingInput = { feeMinor: 12000, largeItemSurchargeMinor: 5000, freeOverMinor: null };

const A3_OAK_MOUNTED: Config = { size: "A3", frame: "OAK", mount: "WHITE" };
const A4_BLACK: Config = { size: "A4", frame: "BLACK", mount: null };
const A4_PRINT: Config = { size: "A4", frame: null, mount: null };

function artwork(code: string, overrides: Partial<ArtworkRef> = {}): ArtworkRef {
  return { code, orientation: "portrait", availableSizes: ["A4", "A3", "A2"], tierCode: "standard", ...overrides };
}

function line(id: string, config: Config, overrides: Partial<CartLineInput> = {}): CartLineInput {
  return { id, artwork: artwork(id.padStart(4, "0")), config, quantity: 1, groupId: null, ...overrides };
}

function cart(lines: CartLineInput[], overrides: Partial<PriceCartInput> = {}): PriceCartInput {
  const groupIds = [...new Set(lines.flatMap((entry) => (entry.groupId === null ? [] : [entry.groupId])))];
  return { lines, groups: groupIds.map((id) => ({ id })), ref: seed, shipping: null, now: NOW, ...overrides };
}

function withRef(change: (ref: ReferenceData) => void): ReferenceData {
  const copy = structuredClone(seed);
  change(copy);
  return copy;
}

function rule(minFramedPieces: number, discountBps: number, overrides: Partial<WallBundleRule> = {}): WallBundleRule {
  return { name: `${minFramedPieces}+`, minFramedPieces, discountBps, active: true, startsAt: null, endsAt: null, ...overrides };
}

function lineById(quote: Quote, id: string): QuoteLine {
  const found = quote.lines.find((entry) => entry.id === id);
  if (!found) throw new Error(`no line ${id}`);
  return found;
}

describe("priceCart: the worked example (06 §11)", () => {
  // Morning Light on its own, plus the living room trio as one wall group.
  const quote = priceCart(
    cart(
      [
        line("142", A3_OAK_MOUNTED),
        line("201", A3_OAK_MOUNTED, { groupId: "trio" }),
        line("202", A3_OAK_MOUNTED, { groupId: "trio" }),
        line("203", A3_OAK_MOUNTED, { groupId: "trio" }),
      ],
      { shipping: GREATER_CAIRO },
    ),
  );

  it("totals EGP 7,435: subtotal 7,600, wall discount 285, delivery 120", () => {
    expect(quote.subtotalMinor).toBe(760000);
    expect(quote.wallDiscountMinor).toBe(28500);
    expect(quote.promoDiscountMinor).toBe(0);
    expect(quote.shippingMinor).toBe(12000);
    expect(quote.codFeeMinor).toBe(0);
    expect(quote.taxMinor).toBe(0);
    expect(quote.totalMinor).toBe(743500);
    expect(quote.hasErrors).toBe(false);
  });

  it("gives the trio 5% for 3 framed pieces and points to the next tier", () => {
    expect(quote.groups).toEqual([
      {
        id: "trio",
        framedPieces: 3,
        subtotalMinor: 570000,
        discountBps: 500,
        discountMinor: 28500,
        nextTier: { minFramedPieces: 5, discountBps: 800, piecesNeeded: 2 },
      },
    ]);
  });

  it("breaks every line down", () => {
    expect(lineById(quote, "142")).toMatchObject({
      ok: true,
      sku: "AR-0142-A3-OAK-MW",
      quantity: 1,
      groupId: null,
      unitPriceMinor: 190000,
      lineSubtotalMinor: 190000,
      wallDiscountMinor: 0,
      lineTotalMinor: 190000,
    });
    for (const id of ["201", "202", "203"]) {
      const entry = lineById(quote, id);
      expect(entry).toMatchObject({
        ok: true,
        groupId: "trio",
        unitPriceMinor: 190000,
        lineSubtotalMinor: 190000,
        wallDiscountMinor: 9500,
        lineTotalMinor: 180500,
      });
      expect(entry.resolved?.outer).toEqual({ w: 460, h: 634 });
      expect(entry.resolved?.parcelClass).toBe("M");
    }
  });

  it("ships the four M pieces as 2 parcels", () => {
    expect(quote.parcels).toEqual({ S: 0, M: 2, L: 0, count: 2, pieces: { S: 0, M: 4, L: 0 } });
  });
});

describe("priceCart: wall groups", () => {
  it("prices the Studio example (04 §9): 5 framed pieces, 8%, EGP 7,084", () => {
    const quote = priceCart(
      cart([
        line("1", { size: "A2", frame: "BLACK", mount: null }, { groupId: "wall" }),
        line("2", { size: "A3", frame: "BLACK", mount: "WHITE" }, { groupId: "wall" }),
        line("3", { size: "A3", frame: "BLACK", mount: "CREAM" }, { groupId: "wall" }),
        line("4", { size: "A4", frame: "BLACK", mount: "WHITE" }, { groupId: "wall" }),
        line("5", { size: "A4", frame: "BLACK", mount: "WHITE" }, { groupId: "wall" }),
      ]),
    );
    expect(quote.subtotalMinor).toBe(770000);
    expect(quote.groups[0]).toMatchObject({ framedPieces: 5, discountBps: 800, discountMinor: 61600 });
    expect(quote.groups[0]?.nextTier).toEqual({ minFramedPieces: 7, discountBps: 1000, piecesNeeded: 2 });
    expect(quote.totalMinor).toBe(708400);
    expect(quote.shippingMinor).toBeNull();
  });

  it("applies the best rule met: 3+ 5%, 5+ 8%, 7+ 10%", () => {
    const priceWith = (pieces: number) =>
      priceCart(cart([line("1", A4_BLACK, { groupId: "wall", quantity: pieces })])).groups[0];
    expect(priceWith(1)).toMatchObject({ discountBps: 0, discountMinor: 0, nextTier: { minFramedPieces: 3, discountBps: 500, piecesNeeded: 2 } });
    expect(priceWith(2)).toMatchObject({ discountBps: 0, nextTier: { piecesNeeded: 1 } });
    expect(priceWith(3)).toMatchObject({ discountBps: 500, discountMinor: 14300, nextTier: { minFramedPieces: 5, piecesNeeded: 2 } });
    expect(priceWith(4)).toMatchObject({ discountBps: 500, nextTier: { minFramedPieces: 5, piecesNeeded: 1 } });
    expect(priceWith(5)).toMatchObject({ discountBps: 800, discountMinor: 38000, nextTier: { minFramedPieces: 7, piecesNeeded: 2 } });
    expect(priceWith(6)).toMatchObject({ discountBps: 800, nextTier: { minFramedPieces: 7, discountBps: 1000, piecesNeeded: 1 } });
    expect(priceWith(7)).toMatchObject({ discountBps: 1000, discountMinor: 66500, nextTier: null });
    expect(priceWith(12)).toMatchObject({ discountBps: 1000, discountMinor: 114000, nextTier: null });
  });

  it("counts framed pieces × quantity across the group's lines", () => {
    const quote = priceCart(
      cart([line("1", A4_BLACK, { groupId: "wall", quantity: 2 }), line("2", A3_OAK_MOUNTED, { groupId: "wall", quantity: 3 })]),
    );
    expect(quote.groups[0]).toMatchObject({ framedPieces: 5, subtotalMinor: 760000, discountBps: 800, discountMinor: 60800 });
    expect(lineById(quote, "1")).toMatchObject({ lineSubtotalMinor: 190000, wallDiscountMinor: 15200, lineTotalMinor: 174800 });
    expect(lineById(quote, "2")).toMatchObject({ lineSubtotalMinor: 570000, wallDiscountMinor: 45600, lineTotalMinor: 524400 });
  });

  it("counts unframed prints toward the subtotal but not toward the tier", () => {
    const short = priceCart(
      cart([
        line("1", A4_BLACK, { groupId: "wall" }),
        line("2", A4_BLACK, { groupId: "wall" }),
        line("3", A4_PRINT, { groupId: "wall", quantity: 4 }),
      ]),
    );
    expect(short.groups[0]).toMatchObject({ framedPieces: 2, subtotalMinor: 330000, discountBps: 0, discountMinor: 0 });
    expect(short.groups[0]?.nextTier).toEqual({ minFramedPieces: 3, discountBps: 500, piecesNeeded: 1 });
    expect(short.wallDiscountMinor).toBe(0);

    const met = priceCart(
      cart([
        line("1", A4_BLACK, { groupId: "wall", quantity: 3 }),
        line("2", A4_PRINT, { groupId: "wall" }),
      ]),
    );
    // 5% of the whole group subtotal, the unframed print included: 320,000 → 16,000.
    expect(met.groups[0]).toMatchObject({ framedPieces: 3, subtotalMinor: 320000, discountMinor: 16000 });
    expect(lineById(met, "1").wallDiscountMinor).toBe(14250);
    expect(lineById(met, "2").wallDiscountMinor).toBe(1750);
  });

  it("rounds the group discount half up to whole pounds", () => {
    // 95,000 + 95,000 + 115,000 = 305,000; 5% = 15,250 → 15,300.
    const quote = priceCart(
      cart([
        line("1", A4_BLACK, { groupId: "wall" }),
        line("2", A4_BLACK, { groupId: "wall" }),
        line("3", { size: "A4", frame: "OAK", mount: null }, { groupId: "wall" }),
      ]),
    );
    expect(quote.groups[0]?.discountMinor).toBe(15300);
    // Largest remainder: floors are 4,765 · 4,765 · 5,768 (2 short); the Oak line has the
    // largest remainder, then the first of the two equal Black lines.
    expect(quote.lines.map((entry) => entry.wallDiscountMinor)).toEqual([4766, 4765, 5769]);
    expect(quote.lines.map((entry) => entry.lineTotalMinor)).toEqual([90234, 90235, 109231]);
    expect(quote.wallDiscountMinor).toBe(15300);
    expect(quote.totalMinor).toBe(305000 - 15300);
  });

  it("never discounts single pieces, however many there are", () => {
    const quote = priceCart(cart([line("1", A4_BLACK, { quantity: 9 }), line("2", A3_OAK_MOUNTED, { quantity: 9 })]));
    expect(quote.groups).toEqual([]);
    expect(quote.wallDiscountMinor).toBe(0);
    expect(quote.totalMinor).toBe(quote.subtotalMinor);
  });

  it("prices each group on its own", () => {
    const quote = priceCart(
      cart([
        line("1", A4_BLACK, { groupId: "a", quantity: 3 }),
        line("2", A4_BLACK, { groupId: "b", quantity: 2 }),
        line("3", A4_BLACK, { groupId: "b", quantity: 3 }),
      ]),
    );
    expect(quote.groups.map((group) => [group.id, group.framedPieces, group.discountBps, group.discountMinor])).toEqual([
      ["a", 3, 500, 14300],
      ["b", 5, 800, 38000],
    ]);
    expect(quote.wallDiscountMinor).toBe(52300);
  });

  it("treats a line naming an unknown group as a single piece", () => {
    const quote = priceCart(cart([line("1", A4_BLACK, { groupId: "ghost", quantity: 3 })], { groups: [] }));
    expect(quote.groups).toEqual([]);
    expect(lineById(quote, "1")).toMatchObject({ ok: true, groupId: null, wallDiscountMinor: 0 });
  });

  it("reports an empty group, and lists a repeated group once", () => {
    const quote = priceCart(cart([line("1", A4_BLACK)], { groups: [{ id: "empty" }, { id: "empty" }] }));
    expect(quote.groups).toEqual([
      {
        id: "empty",
        framedPieces: 0,
        subtotalMinor: 0,
        discountBps: 0,
        discountMinor: 0,
        nextTier: { minFramedPieces: 3, discountBps: 500, piecesNeeded: 3 },
      },
    ]);
  });
});

describe("priceCart: bundle rules", () => {
  const threeFramed = [line("1", A4_BLACK, { groupId: "wall", quantity: 3 })];
  const priceWithRules = (bundleRules: WallBundleRule[], now = NOW) =>
    priceCart(
      cart(threeFramed, {
        now,
        ref: withRef((copy) => {
          copy.bundleRules = bundleRules;
        }),
      }),
    ).groups[0];

  it("skips inactive rules", () => {
    expect(priceWithRules([rule(3, 500, { active: false })])).toMatchObject({ discountBps: 0, discountMinor: 0, nextTier: null });
  });

  it("applies a rule only inside its date window: start inclusive, end exclusive", () => {
    const windowed = [rule(3, 500, { startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-31T00:00:00Z" })];
    expect(priceWithRules(windowed, "2026-11-30T23:59:59Z")?.discountBps).toBe(0);
    expect(priceWithRules(windowed, "2026-12-01T00:00:00Z")?.discountBps).toBe(500);
    expect(priceWithRules(windowed, "2026-12-15T12:00:00Z")?.discountBps).toBe(500);
    expect(priceWithRules(windowed, "2026-12-30T23:59:59Z")?.discountBps).toBe(500);
    expect(priceWithRules(windowed, "2026-12-31T00:00:00Z")?.discountBps).toBe(0);
    expect(priceWithRules([rule(3, 500, { startsAt: "2026-12-01T00:00:00Z" })], "2030-01-01T00:00:00Z")?.discountBps).toBe(500);
    expect(priceWithRules([rule(3, 500, { endsAt: "2026-12-31T00:00:00Z" })], "2020-01-01T00:00:00Z")?.discountBps).toBe(500);
  });

  it("compares instants, not strings, across time-zone offsets", () => {
    // 01:00+02:00 is 23:00Z the day before: still ahead of a 22:30Z clock.
    const windowed = [rule(3, 500, { startsAt: "2026-12-01T01:00:00+02:00" })];
    expect(priceWithRules(windowed, "2026-11-30T22:30:00Z")?.discountBps).toBe(0);
    expect(priceWithRules(windowed, "2026-11-30T23:00:00Z")?.discountBps).toBe(500);
  });

  it("gives no dated discount when the clock cannot be read", () => {
    const rules = [rule(3, 500), rule(3, 900, { startsAt: "2026-12-01T00:00:00Z" })];
    expect(priceWithRules(rules, "not a date")?.discountBps).toBe(500);
    expect(priceWithRules(rules, NOW)?.discountBps).toBe(900);
  });

  it("picks the largest discount among the rules met, whatever their order", () => {
    expect(priceWithRules([rule(2, 700), rule(3, 500), rule(1, 300)])?.discountBps).toBe(700);
  });

  it("nudges only toward a rule that is better than the current one", () => {
    // 4+ gives less than what 3 pieces already have, so the next tier is 6+.
    const group = priceWithRules([rule(3, 500), rule(4, 400), rule(6, 900), rule(8, 1200, { active: false })]);
    expect(group?.nextTier).toEqual({ minFramedPieces: 6, discountBps: 900, piecesNeeded: 3 });
  });

  it("has no discount and no next tier without rules", () => {
    expect(priceWithRules([])).toMatchObject({ discountBps: 0, discountMinor: 0, nextTier: null });
  });

  it("never discounts more than the group's subtotal", () => {
    const quote = priceCart(
      cart([line("1", A4_PRINT, { groupId: "wall" }), line("2", A4_BLACK, { groupId: "wall" })], {
        ref: withRef((copy) => {
          copy.bundleRules = [rule(1, 10_000)];
          copy.settings.discountRoundingMinor = 200_000; // 130,000 would round up to 200,000
        }),
      }),
    );
    expect(quote.groups[0]).toMatchObject({ subtotalMinor: 130000, discountMinor: 130000 });
    expect(quote.lines.map((entry) => entry.lineTotalMinor)).toEqual([0, 0]);
    expect(quote.totalMinor).toBe(0);
  });
});

describe("priceCart: lines that cannot be sold", () => {
  const good = line("ok", A3_OAK_MOUNTED, { groupId: "wall", quantity: 2 });

  it("reports each failure and leaves it out of every sum", () => {
    const quote = priceCart(
      cart(
        [
          good,
          line("size", { size: "A1", frame: null, mount: null }, { groupId: "wall" }),
          line("mount", { size: "A3", frame: null, mount: "WHITE" }, { groupId: "wall" }),
          line("frame", { size: "A3", frame: "GOLD", mount: null }, { groupId: "wall" }),
          line("tier", A4_BLACK, { groupId: "wall", artwork: artwork("0009", { tierCode: "gold" }) }),
          line("zero", A4_BLACK, { groupId: "wall", quantity: 0 }),
          line("half", A4_BLACK, { groupId: "wall", quantity: 1.5 }),
          line("negative", A4_BLACK, { groupId: "wall", quantity: -2 }),
        ],
        { shipping: GREATER_CAIRO },
      ),
    );

    expect(quote.hasErrors).toBe(true);
    expect(quote.lines.map((entry) => [entry.id, entry.ok, entry.ok ? null : entry.error])).toEqual([
      ["ok", true, null],
      ["size", false, "SIZE_NOT_AVAILABLE"],
      ["mount", false, "MOUNT_REQUIRES_FRAME"],
      ["frame", false, "FRAME_INACTIVE"],
      ["tier", false, "UNKNOWN_TIER"],
      ["zero", false, "INVALID_QUANTITY"],
      ["half", false, "INVALID_QUANTITY"],
      ["negative", false, "INVALID_QUANTITY"],
    ]);
    for (const entry of quote.lines.filter((candidate) => !candidate.ok)) {
      expect(entry).toMatchObject({ unitPriceMinor: 0, lineSubtotalMinor: 0, wallDiscountMinor: 0, lineTotalMinor: 0 });
    }

    // Only the good line counts: 2 framed pieces, no tier, one parcel.
    expect(quote.subtotalMinor).toBe(380000);
    expect(quote.groups[0]).toMatchObject({ framedPieces: 2, subtotalMinor: 380000, discountMinor: 0 });
    expect(quote.parcels).toEqual({ S: 0, M: 1, L: 0, count: 1, pieces: { S: 0, M: 2, L: 0 } });
    expect(quote.totalMinor).toBe(392000);
  });

  it("keeps the resolved configuration when only the price is missing", () => {
    const ref = withRef((copy) => {
      copy.priceRules = copy.priceRules.filter((entry) => !(entry.sizeCode === "A4" && entry.frameCode === "BLACK"));
    });
    const quote = priceCart(cart([line("7", A4_BLACK)], { ref }));
    const entry = lineById(quote, "7");
    expect(entry).toMatchObject({ ok: false, error: "NO_PRICE_RULE", sku: "AR-0007-A4-BLK-NM", lineTotalMinor: 0 });
    expect(entry.resolved?.outer).toEqual({ w: 250, h: 337 });
    expect(quote.subtotalMinor).toBe(0);
  });

  it("has no SKU or resolved configuration when the line does not resolve", () => {
    const quote = priceCart(cart([line("1", { size: "A3", frame: "GOLD", mount: null })]));
    expect(lineById(quote, "1")).toMatchObject({ ok: false, sku: null, resolved: null });
  });

  it("reports OVERSIZE and MOUNT_INACTIVE from the reference data", () => {
    const ref = withRef((copy) => {
      copy.frames[0]!.faceWidthMm = 40; // BLACK: mounted A2 becomes 664 × 911
      copy.mounts[1]!.active = false; // CREAM
    });
    const quote = priceCart(
      cart([line("1", { size: "A2", frame: "BLACK", mount: "WHITE" }), line("2", { size: "A3", frame: "OAK", mount: "CREAM" })], { ref }),
    );
    expect(quote.lines.map((entry) => (entry.ok ? null : entry.error))).toEqual(["OVERSIZE", "MOUNT_INACTIVE"]);
  });

  it("does not let a failed line lift its group into a tier", () => {
    const quote = priceCart(
      cart([
        line("1", A4_BLACK, { groupId: "wall", quantity: 2 }),
        line("2", { size: "A3", frame: "GOLD", mount: null }, { groupId: "wall", quantity: 5 }),
      ]),
    );
    expect(quote.groups[0]).toMatchObject({ framedPieces: 2, discountBps: 0, discountMinor: 0 });
  });

  it("prices an empty cart as zero", () => {
    const quote = priceCart(cart([], { shipping: GREATER_CAIRO }));
    expect(quote).toEqual({
      lines: [],
      groups: [],
      subtotalMinor: 0,
      wallDiscountMinor: 0,
      promoDiscountMinor: 0,
      shippingMinor: 0,
      codFeeMinor: 0,
      taxMinor: 0,
      totalMinor: 0,
      parcels: { S: 0, M: 0, L: 0, count: 0, pieces: { S: 0, M: 0, L: 0 } },
      hasErrors: false,
    } satisfies Quote);
  });
});

describe("priceCart: delivery", () => {
  const A2_MOUNTED: Config = { size: "A2", frame: "WALNUT", mount: "CREAM" };

  it("is null until a zone is known, and the total leaves it out", () => {
    const quote = priceCart(cart([line("1", A3_OAK_MOUNTED)]));
    expect(quote.shippingMinor).toBeNull();
    expect(quote.totalMinor).toBe(190000);
  });

  it("charges the zone's flat fee once per order", () => {
    const quote = priceCart(cart([line("1", A4_PRINT, { quantity: 7 }), line("2", A3_OAK_MOUNTED, { quantity: 3 })], { shipping: GREATER_CAIRO }));
    expect(quote.shippingMinor).toBe(12000);
    expect(quote.parcels).toEqual({ S: 3, M: 2, L: 0, count: 5, pieces: { S: 7, M: 3, L: 0 } });
  });

  it("adds the large-item surcharge once when any parcel is L", () => {
    const quote = priceCart(cart([line("1", A2_MOUNTED, { quantity: 2 }), line("2", A4_PRINT)], { shipping: GREATER_CAIRO }));
    expect(quote.parcels).toEqual({ S: 1, M: 0, L: 2, count: 3, pieces: { S: 1, M: 0, L: 2 } });
    expect(quote.shippingMinor).toBe(17000);
    expect(quote.totalMinor).toBe(2 * 310000 + 35000 + 17000);
  });

  it("is free from the threshold, measured after discounts", () => {
    const lines = [line("1", A3_OAK_MOUNTED, { groupId: "wall", quantity: 3 })]; // 570,000 − 28,500 = 541,500
    const priceWith = (freeOverMinor: number | null) =>
      priceCart(cart(lines, { shipping: { ...GREATER_CAIRO, freeOverMinor } }));

    expect(priceWith(541500).shippingMinor).toBe(0);
    expect(priceWith(541500).totalMinor).toBe(541500);
    expect(priceWith(541501).shippingMinor).toBe(12000);
    // The subtotal alone would pass this threshold; the discounted amount does not.
    expect(priceWith(570000).shippingMinor).toBe(12000);
    expect(priceWith(null).shippingMinor).toBe(12000);
  });

  it("waives the surcharge too when delivery is free", () => {
    const quote = priceCart(cart([line("1", A2_MOUNTED)], { shipping: { ...GREATER_CAIRO, freeOverMinor: 300000 } }));
    expect(quote.parcels.L).toBe(1);
    expect(quote.shippingMinor).toBe(0);
  });

  it("charges nothing when there is nothing to deliver", () => {
    const quote = priceCart(cart([line("1", { size: "A1", frame: null, mount: null })], { shipping: GREATER_CAIRO }));
    expect(quote.shippingMinor).toBe(0);
    expect(quote.totalMinor).toBe(0);
    expect(quote.hasErrors).toBe(true);
  });
});

describe("estimateParcels", () => {
  const pack = (S: number, M: number, L: number) =>
    estimateParcels([
      { parcelClass: "S", quantity: S },
      { parcelClass: "M", quantity: M },
      { parcelClass: "L", quantity: L },
    ]);

  it("packs up to 3 S, 2 M or 1 L per parcel", () => {
    expect(pack(0, 0, 0)).toEqual({ S: 0, M: 0, L: 0, count: 0, pieces: { S: 0, M: 0, L: 0 } });
    expect(pack(1, 0, 0).count).toBe(1);
    expect(pack(3, 0, 0).count).toBe(1);
    expect(pack(4, 0, 0).count).toBe(2);
    expect(pack(0, 2, 0).count).toBe(1);
    expect(pack(0, 3, 0).count).toBe(2);
    expect(pack(0, 4, 0)).toEqual({ S: 0, M: 2, L: 0, count: 2, pieces: { S: 0, M: 4, L: 0 } });
    expect(pack(0, 0, 3).count).toBe(3);
    expect(pack(7, 5, 2)).toEqual({ S: 3, M: 3, L: 2, count: 8, pieces: { S: 7, M: 5, L: 2 } });
  });

  it("adds up pieces of one class across lines before packing", () => {
    const parcels = estimateParcels([
      { parcelClass: "S", quantity: 2 },
      { parcelClass: "M", quantity: 1 },
      { parcelClass: "S", quantity: 2 },
      { parcelClass: "M", quantity: 1 },
    ]);
    expect(parcels).toEqual({ S: 2, M: 1, L: 0, count: 3, pieces: { S: 4, M: 2, L: 0 } });
  });

  it("is empty for no lines", () => {
    expect(estimateParcels([]).count).toBe(0);
  });
});

describe("allocateProportionally (largest remainder)", () => {
  it("splits exactly when the shares are whole", () => {
    expect(allocateProportionally(28500, [190000, 190000, 190000])).toEqual([9500, 9500, 9500]);
    expect(allocateProportionally(16000, [285000, 35000])).toEqual([14250, 1750]);
  });

  it("gives the leftover piasters to the largest remainders, earlier lines first on a tie", () => {
    expect(allocateProportionally(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocateProportionally(101, [1, 1, 1])).toEqual([34, 34, 33]);
    // Exact shares 1.43 · 1.43 · 1.43 · 5.71: the 4th line has the largest remainder, then the 1st.
    expect(allocateProportionally(10, [1, 1, 1, 4])).toEqual([2, 1, 1, 6]);
    expect(allocateProportionally(15300, [95000, 95000, 115000])).toEqual([4766, 4765, 5769]);
  });

  it("gives nothing to a zero weight, and nothing at all without a total or weights", () => {
    expect(allocateProportionally(100, [0, 5, 0, 5])).toEqual([0, 50, 0, 50]);
    expect(allocateProportionally(1, [0, 3, 3])).toEqual([0, 1, 0]);
    expect(allocateProportionally(0, [5, 5])).toEqual([0, 0]);
    expect(allocateProportionally(100, [0, 0])).toEqual([0, 0]);
    expect(allocateProportionally(100, [])).toEqual([]);
  });

  it("stays exact where a float product would not", () => {
    const weights = [3_333_333_333_333, 3_333_333_333_333, 3_333_333_333_334];
    const shares = allocateProportionally(9_999_999_999_999, weights);
    expect(shares.reduce((sum, share) => sum + share, 0)).toBe(9_999_999_999_999);
    expect(shares).toEqual([3_333_333_333_333, 3_333_333_333_333, 3_333_333_333_333]);
  });

  it("always sums to the total, never exceeds a weight, and stays within a piaster of the exact share", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 50_000_000 }), { maxLength: 12 }), fc.double({ min: 0, max: 1, noNaN: true }), (weights, fraction) => {
        const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
        const total = Math.floor(weightSum * fraction);
        const shares = allocateProportionally(total, weights);

        expect(shares).toHaveLength(weights.length);
        expect(shares.reduce((sum, share) => sum + share, 0)).toBe(weightSum === 0 ? 0 : total);
        shares.forEach((share, index) => {
          const weight = weights[index] ?? 0;
          expect(Number.isInteger(share)).toBe(true);
          expect(share).toBeGreaterThanOrEqual(0);
          expect(share).toBeLessThanOrEqual(weight);
          if (weightSum > 0) {
            const floor = Number((BigInt(total) * BigInt(weight)) / BigInt(weightSum));
            expect(share === floor || share === floor + 1).toBe(true);
          }
        });
      }),
    );
  });
});

describe("priceCart: properties", () => {
  const artworks: ArtworkRef[] = [
    artwork("0001"),
    artwork("0002", { orientation: "landscape", tierCode: "signature" }),
    artwork("0003", { tierCode: "limited", availableSizes: ["A4", "A3"] }),
    artwork("0004", { availableSizes: ["A2"] }),
    artwork("0005", { tierCode: "gold" }), // unknown tier: never priced
  ];

  // Mostly valid, with some configurations that cannot resolve.
  const configArb: fc.Arbitrary<Config> = fc.record({
    size: fc.constantFrom("A4", "A3", "A2", "A2", "A1", "A9"),
    frame: fc.constantFrom(null, "BLACK", "WHITE", "OAK", "WALNUT", "GOLD"),
    mount: fc.constantFrom(null, null, "WHITE", "CREAM", "PINK"),
  });

  const lineArb: fc.Arbitrary<CartLineInput> = fc.record({
    id: fc.uuid(),
    artwork: fc.constantFrom(...artworks),
    config: configArb,
    quantity: fc.oneof({ weight: 9, arbitrary: fc.integer({ min: 1, max: 30 }) }, { weight: 1, arbitrary: fc.constantFrom(0, -1, 2.5) }),
    groupId: fc.constantFrom(null, "g1", "g2", "g3", "ghost"),
  });

  const ruleArb: fc.Arbitrary<WallBundleRule> = fc.record({
    name: fc.constant("rule"),
    minFramedPieces: fc.integer({ min: 1, max: 12 }),
    discountBps: fc.integer({ min: 0, max: 10_000 }),
    active: fc.boolean(),
    startsAt: fc.constantFrom(null, "2026-01-01T00:00:00Z", "2027-01-01T00:00:00Z"),
    endsAt: fc.constantFrom(null, "2026-06-01T00:00:00Z", "2027-06-01T00:00:00Z"),
  });

  const shippingArb: fc.Arbitrary<ShippingInput | null> = fc.option(
    fc.record({
      feeMinor: fc.integer({ min: 0, max: 50_000 }),
      largeItemSurchargeMinor: fc.integer({ min: 0, max: 20_000 }),
      freeOverMinor: fc.option(fc.integer({ min: 0, max: 2_000_000 }), { nil: null }),
    }),
    { nil: null },
  );

  const inputArb: fc.Arbitrary<PriceCartInput> = fc
    .record({
      lines: fc.array(lineArb, { maxLength: 14 }),
      bundleRules: fc.oneof(fc.constant(seed.bundleRules), fc.array(ruleArb, { maxLength: 5 })),
      roundingMinor: fc.constantFrom(1, 100, 1000),
      discountRoundingMinor: fc.constantFrom(1, 100, 1000, 100_000),
      shipping: shippingArb,
      now: fc.constantFrom(NOW, "2025-01-01T00:00:00Z", "2027-03-01T00:00:00Z"),
    })
    .map(({ lines, bundleRules, roundingMinor, discountRoundingMinor, shipping, now }) => ({
      lines,
      groups: [{ id: "g1" }, { id: "g2" }, { id: "g3" }],
      ref: { ...seed, bundleRules, settings: { ...seed.settings, roundingMinor, discountRoundingMinor } },
      shipping,
      now,
    }));

  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

  it("allocations sum to the discounts", () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const quote = priceCart(input);
        for (const group of quote.groups) {
          const members = quote.lines.filter((entry) => entry.ok && entry.groupId === group.id);
          expect(sum(members.map((entry) => entry.wallDiscountMinor))).toBe(group.discountMinor);
          expect(sum(members.map((entry) => entry.lineSubtotalMinor))).toBe(group.subtotalMinor);
          expect(group.discountMinor).toBeLessThanOrEqual(group.subtotalMinor);
          if (group.discountBps === 0) expect(group.discountMinor).toBe(0);
        }
        expect(sum(quote.groups.map((group) => group.discountMinor))).toBe(quote.wallDiscountMinor);
        expect(sum(quote.lines.map((entry) => entry.wallDiscountMinor))).toBe(quote.wallDiscountMinor);
        expect(sum(quote.lines.filter((entry) => entry.groupId === null).map((entry) => entry.wallDiscountMinor))).toBe(0);
      }),
    );
  });

  it("no amount is negative or fractional, and every total adds up", () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const quote = priceCart(input);
        const amounts = [
          quote.subtotalMinor,
          quote.wallDiscountMinor,
          quote.promoDiscountMinor,
          quote.shippingMinor ?? 0,
          quote.codFeeMinor,
          quote.taxMinor,
          quote.totalMinor,
          ...quote.lines.flatMap((entry) => [entry.unitPriceMinor, entry.lineSubtotalMinor, entry.wallDiscountMinor, entry.lineTotalMinor]),
          ...quote.groups.flatMap((group) => [group.subtotalMinor, group.discountMinor, group.framedPieces]),
        ];
        for (const amount of amounts) {
          expect(Number.isSafeInteger(amount)).toBe(true);
          expect(amount).toBeGreaterThanOrEqual(0);
        }

        for (const entry of quote.lines) {
          if (entry.ok) {
            // The `order-items` check constraint (06 §7).
            expect(entry.lineSubtotalMinor).toBe(entry.unitPriceMinor * entry.quantity);
            expect(entry.lineTotalMinor).toBe(entry.lineSubtotalMinor - entry.wallDiscountMinor);
            expect(entry.unitPriceMinor).toBeGreaterThan(0);
          } else {
            expect(entry.lineSubtotalMinor + entry.wallDiscountMinor + entry.lineTotalMinor + entry.unitPriceMinor).toBe(0);
          }
        }

        expect(quote.subtotalMinor).toBe(sum(quote.lines.map((entry) => entry.lineSubtotalMinor)));
        // The `orders` check constraint (06 §7).
        expect(quote.totalMinor).toBe(
          quote.subtotalMinor - quote.wallDiscountMinor - quote.promoDiscountMinor + (quote.shippingMinor ?? 0) + quote.codFeeMinor + quote.taxMinor,
        );
        expect(quote.totalMinor).toBe(sum(quote.lines.map((entry) => entry.lineTotalMinor)) + (quote.shippingMinor ?? 0));
        expect(quote.shippingMinor === null).toBe(input.shipping === null);
        expect(quote.hasErrors).toBe(quote.lines.some((entry) => !entry.ok));
        expect(quote.lines.map((entry) => entry.id)).toEqual(input.lines.map((entry) => entry.id));
      }),
    );
  });

  it("the same input gives the same quote, and the input is left untouched", () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const before = structuredClone(input);
        const first = priceCart(input);
        expect(input).toEqual(before);
        expect(priceCart(input)).toEqual(first);
        // A structurally equal copy, as when client and server each build the input.
        expect(priceCart(structuredClone(input))).toEqual(first);
        expect(JSON.stringify(priceCart(before))).toBe(JSON.stringify(first));
      }),
    );
  });

  it("parcels cover every priced piece", () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const quote = priceCart(input);
        const pieces = sum(quote.lines.filter((entry) => entry.ok).map((entry) => entry.quantity));
        const { parcels } = quote;
        expect(parcels.pieces.S + parcels.pieces.M + parcels.pieces.L).toBe(pieces);
        expect(parcels.count).toBe(parcels.S + parcels.M + parcels.L);
        expect(parcels.S).toBe(Math.ceil(parcels.pieces.S / 3));
        expect(parcels.M).toBe(Math.ceil(parcels.pieces.M / 2));
        expect(parcels.L).toBe(parcels.pieces.L);
      }),
    );
  });

  it("a wall discount never raises the total, and adding a framed piece never lowers the tier", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20 }), configArb, (pieces, config) => {
        const framed: Config = { ...config, frame: config.frame ?? "OAK" };
        const grouped = priceCart(cart([line("1", framed, { groupId: "wall", quantity: pieces })]));
        const single = priceCart(cart([line("1", framed, { quantity: pieces })]));
        const more = priceCart(cart([line("1", framed, { groupId: "wall", quantity: pieces + 1 })]));
        expect(grouped.totalMinor).toBeLessThanOrEqual(single.totalMinor);
        expect(more.groups[0]?.discountBps ?? 0).toBeGreaterThanOrEqual(grouped.groups[0]?.discountBps ?? 0);
      }),
    );
  });
});
