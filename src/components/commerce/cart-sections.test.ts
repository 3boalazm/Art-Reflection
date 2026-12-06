import { describe, expect, it } from "vitest";

import type { CartGroupView, CartLineView } from "@/lib/cart/view";

import {
  cartProblemKey,
  productHref,
  sectionCart,
  staleAfter,
  unavailableReason,
  wallPictureItems,
} from "./cart-sections";

const resolved = {
  sku: "AR-0001-A3-OAK",
  config: { size: "A3", frame: "OAK", mount: null },
  orientation: "portrait" as const,
  print: { w: 297, h: 420 },
  board: { w: 297, h: 420 },
  sight: { w: 287, h: 410 },
  window: { w: 287, h: 410 },
  outer: { w: 337, h: 460 },
  faceWidthMm: 25,
  depthMm: 30,
  mountBorder: null,
  parcelClass: "M" as const,
};

function line(overrides: Partial<CartLineView> = {}): CartLineView {
  return {
    id: "l1",
    artworkSlug: "quiet-dunes",
    groupId: null,
    quantity: 1,
    config: { size: "A3", frame: "OAK", mount: null },
    available: true,
    error: null,
    title: { en: "Quiet dunes", ar: "كثبان هادئة" },
    alt: { en: "Dunes", ar: "كثبان" },
    image: { src: "/a.jpg", width: 100, height: 140, swatchHex: "#cccccc" },
    orientation: "portrait",
    frameName: { en: "Oak", ar: "بلوط" },
    frameSwatchHex: "#c49a6c",
    mountName: null,
    mountHex: null,
    sku: "AR-0001-A3-OAK",
    resolved,
    unitPriceMinor: 115000,
    lineSubtotalMinor: 115000,
    wallDiscountMinor: 0,
    lineTotalMinor: 115000,
    ...overrides,
  };
}

function group(overrides: Partial<CartGroupView> = {}): CartGroupView {
  return {
    id: "g1",
    name: "Living room",
    lineIds: ["g1_a", "g1_b"],
    wall: { widthMm: 3000, heightMm: 2500, colorHex: "#eeeeee" },
    placements: [
      { lineId: "g1_a", xMm: 100, yMm: 200 },
      { lineId: "g1_b", xMm: 600, yMm: 200 },
    ],
    framedPieces: 2,
    subtotalMinor: 230000,
    discountBps: 500,
    discountMinor: 11500,
    totalMinor: 218500,
    nextTier: null,
    ...overrides,
  };
}

describe("sectionCart", () => {
  it("separates single pieces from each wall's pieces, keeping the cart's order", () => {
    const lines = [
      line({ id: "s1" }),
      line({ id: "g1_a", groupId: "g1" }),
      line({ id: "s2" }),
      line({ id: "g1_b", groupId: "g1" }),
    ];
    const sections = sectionCart({ lines, groups: [group()] });
    expect(sections.singles.map((item) => item.id)).toEqual(["s1", "s2"]);
    expect(sections.walls).toHaveLength(1);
    expect(sections.walls[0]?.lines.map((item) => item.id)).toEqual(["g1_a", "g1_b"]);
  });

  it("shows a line whose group is gone as a single piece, so it can still be removed", () => {
    const sections = sectionCart({ lines: [line({ id: "x", groupId: "missing" })], groups: [] });
    expect(sections.singles.map((item) => item.id)).toEqual(["x"]);
    expect(sections.walls).toEqual([]);
  });
});

describe("productHref", () => {
  it("links to the product page with the configuration selected", () => {
    expect(productHref("quiet-dunes", { size: "A3", frame: "OAK", mount: "WHITE" })).toBe(
      "/art/quiet-dunes?size=A3&frame=OAK&mount=WHITE",
    );
  });

  it("writes an explicit none for an unframed print", () => {
    expect(productHref("quiet-dunes", { size: "A4", frame: null, mount: null })).toBe(
      "/art/quiet-dunes?size=A4&frame=none&mount=none",
    );
  });
});

describe("unavailableReason", () => {
  it.each([
    ["UNAVAILABLE", "work"],
    ["SIZE_NOT_AVAILABLE", "size"],
    ["FRAME_INACTIVE", "frame"],
    ["MOUNT_INACTIVE", "mount"],
    ["NO_PRICE_RULE", "config"],
    ["OVERSIZE", "config"],
    [null, "config"],
  ])("%s reads as %s", (error, expected) => {
    expect(unavailableReason(error)).toBe(expected);
  });
});

describe("cartProblemKey", () => {
  it.each([
    ["NETWORK", "network"],
    ["CART_CHANGED", "cartChanged"],
    ["NOT_FOUND", "notFound"],
    ["CART_LIMIT", "limit"],
    ["RATE_LIMITED", "rateLimited"],
    ["INTERNAL", "generic"],
    ["FORBIDDEN_ORIGIN", "generic"],
  ])("%s reads as %s", (code, expected) => {
    expect(cartProblemKey({ code })).toBe(expected);
  });

  it("reads a rejected quantity as the limit, and any other validation failure as generic", () => {
    expect(cartProblemKey({ code: "VALIDATION_FAILED", errors: [{ field: "quantity", code: "OUT_OF_RANGE" }] })).toBe(
      "limit",
    );
    expect(cartProblemKey({ code: "VALIDATION_FAILED", errors: [{ field: "lineId", code: "LINE_IN_GROUP" }] })).toBe(
      "generic",
    );
    expect(cartProblemKey({ code: "VALIDATION_FAILED" })).toBe("generic");
  });
});

describe("staleAfter", () => {
  it("asks for a fresh read only when the cart on screen may be out of date", () => {
    expect(staleAfter("CART_CHANGED")).toBe(true);
    expect(staleAfter("NOT_FOUND")).toBe(true);
    expect(staleAfter("NETWORK")).toBe(false);
    expect(staleAfter("RATE_LIMITED")).toBe(false);
  });
});

describe("wallPictureItems", () => {
  it("places each drawable piece where the design put it", () => {
    const section = {
      group: group(),
      lines: [line({ id: "g1_a", groupId: "g1" }), line({ id: "g1_b", groupId: "g1" })],
    };
    expect(wallPictureItems(section).map((item) => [item.id, item.xMm, item.yMm])).toEqual([
      ["g1_a", 100, 200],
      ["g1_b", 600, 200],
    ]);
  });

  it("leaves a piece off the picture when the catalog no longer has it", () => {
    const section = {
      group: group(),
      lines: [
        line({ id: "g1_a", groupId: "g1" }),
        line({ id: "g1_b", groupId: "g1", available: false, image: null, resolved: null }),
      ],
    };
    expect(wallPictureItems(section).map((item) => item.id)).toEqual(["g1_a"]);
  });
});
