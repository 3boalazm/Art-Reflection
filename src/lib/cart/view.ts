import type { CatalogSnapshot } from "@/lib/catalog/port";
import { toArtworkRef } from "@/lib/catalog/refs";
import type { ArtworkImage, StoreMode } from "@/lib/catalog/types";
import { findGovernorate } from "@/lib/geo/governorates";
import { priceCart } from "@/lib/pricing/cart";
import type { Config, Orientation, Quote, QuoteNextTier, ResolvedConfiguration, ShippingInput } from "@/lib/pricing/types";
import type { Bilingual } from "@/lib/types";

import { countPieces } from "./operations";
import type { Cart } from "./types";

/**
 * The cart as the customer sees it: every line joined to its artwork and
 * priced by `priceCart()`. Built on the server for every read and write, so
 * the browser never computes or sends a price (D16). Text is bilingual; the
 * client picks its locale.
 */

export interface CartLineView {
  id: string;
  artworkSlug: string;
  groupId: string | null;
  quantity: number;
  config: Config;
  /** False when the work is no longer in the catalog or the configuration can't be made. */
  available: boolean;
  /** Why not: `UNAVAILABLE` or a pricing error code. */
  error: string | null;
  title: Bilingual | null;
  alt: Bilingual | null;
  image: ArtworkImage | null;
  orientation: Orientation | null;
  frameName: Bilingual | null;
  frameSwatchHex: string | null;
  mountName: Bilingual | null;
  mountHex: string | null;
  sku: string | null;
  resolved: ResolvedConfiguration | null;
  unitPriceMinor: number;
  lineSubtotalMinor: number;
  wallDiscountMinor: number;
  lineTotalMinor: number;
}

export interface CartGroupView {
  id: string;
  name: string;
  lineIds: string[];
  wall: { widthMm: number; heightMm: number; colorHex: string };
  /** Where each line hangs, for the cart's small wall render. */
  placements: { lineId: string; xMm: number; yMm: number }[];
  framedPieces: number;
  subtotalMinor: number;
  discountBps: number;
  discountMinor: number;
  totalMinor: number;
  nextTier: QuoteNextTier | null;
}

export interface CartTotals {
  subtotalMinor: number;
  wallDiscountMinor: number;
  /** Null: not part of this total. In preview mode delivery is agreed when the request is confirmed. */
  shippingMinor: number | null;
  totalMinor: number;
}

export interface CartView {
  version: number;
  /** Pieces, counting quantities. */
  count: number;
  empty: boolean;
  mode: StoreMode;
  lines: CartLineView[];
  groups: CartGroupView[];
  totals: CartTotals;
  hasErrors: boolean;
}

export const EMPTY_CART_VIEW = (mode: StoreMode): CartView => ({
  version: 0,
  count: 0,
  empty: true,
  mode,
  lines: [],
  groups: [],
  totals: { subtotalMinor: 0, wallDiscountMinor: 0, shippingMinor: null, totalMinor: 0 },
  hasErrors: false,
});

/** Delivery is priced only in a live store with a known governorate. */
export function shippingFor(snapshot: CatalogSnapshot, governorateCode: string | null): ShippingInput | null {
  if (snapshot.settings.mode !== "live" || !governorateCode) {
    return null;
  }
  const zoneCode = findGovernorate(governorateCode)?.zoneCode;
  const zone = snapshot.shippingZones.find((item) => item.code === zoneCode);
  return zone
    ? {
        feeMinor: zone.feeMinor,
        largeItemSurchargeMinor: zone.largeItemSurchargeMinor,
        freeOverMinor: zone.freeOverMinor,
      }
    : null;
}

export function quoteCart(
  cart: Pick<Cart, "lines" | "groups">,
  snapshot: CatalogSnapshot,
  options: { now: string; governorateCode?: string | null },
): { quote: Quote; missing: Set<string> } {
  const bySlug = new Map(snapshot.artworks.map((artwork) => [artwork.slug, artwork]));
  const missing = new Set<string>();
  const lines = [];
  for (const line of cart.lines) {
    const artwork = bySlug.get(line.artworkSlug);
    if (!artwork) {
      missing.add(line.id);
      continue;
    }
    lines.push({
      id: line.id,
      artwork: toArtworkRef(artwork),
      config: line.config,
      quantity: line.quantity,
      groupId: line.groupId,
    });
  }
  const quote = priceCart({
    lines,
    groups: cart.groups.map((group) => ({ id: group.id })),
    ref: snapshot.reference,
    shipping: shippingFor(snapshot, options.governorateCode ?? null),
    now: options.now,
  });
  return { quote, missing };
}

export function buildCartView(
  cart: Pick<Cart, "version" | "lines" | "groups">,
  snapshot: CatalogSnapshot,
  options: { now: string; governorateCode?: string | null },
): CartView {
  const { quote, missing } = quoteCart(cart, snapshot, options);
  const bySlug = new Map(snapshot.artworks.map((artwork) => [artwork.slug, artwork]));
  const quoted = new Map(quote.lines.map((line) => [line.id, line]));
  const frames = new Map(snapshot.reference.frames.map((frame) => [frame.code, frame]));
  const mounts = new Map(snapshot.reference.mounts.map((mount) => [mount.code, mount]));

  const lines: CartLineView[] = cart.lines.map((line) => {
    const artwork = bySlug.get(line.artworkSlug) ?? null;
    const priced = quoted.get(line.id) ?? null;
    const frame = line.config.frame ? (frames.get(line.config.frame) ?? null) : null;
    const mount = line.config.mount ? (mounts.get(line.config.mount) ?? null) : null;
    const available = artwork !== null && priced !== null && priced.ok;
    return {
      id: line.id,
      artworkSlug: line.artworkSlug,
      groupId: line.groupId,
      quantity: line.quantity,
      config: line.config,
      available,
      error: available ? null : priced && !priced.ok ? priced.error : "UNAVAILABLE",
      title: artwork?.title ?? null,
      alt: artwork?.alt ?? null,
      image: artwork?.image ?? null,
      orientation: artwork?.orientation ?? null,
      frameName: frame?.name ?? null,
      frameSwatchHex: frame?.swatchHex ?? null,
      mountName: mount?.name ?? null,
      mountHex: mount?.hex ?? null,
      sku: priced?.sku ?? null,
      resolved: priced?.resolved ?? null,
      unitPriceMinor: priced?.unitPriceMinor ?? 0,
      lineSubtotalMinor: priced?.lineSubtotalMinor ?? 0,
      wallDiscountMinor: priced?.wallDiscountMinor ?? 0,
      lineTotalMinor: priced?.lineTotalMinor ?? 0,
    };
  });

  const groups: CartGroupView[] = cart.groups.map((group) => {
    const priced = quote.groups.find((item) => item.id === group.id);
    const lineIds = cart.lines.filter((line) => line.groupId === group.id).map((line) => line.id);
    return {
      id: group.id,
      name: group.name,
      lineIds,
      wall: {
        widthMm: group.design.wall.widthMm,
        heightMm: group.design.wall.heightMm,
        colorHex: group.design.wall.colorHex,
      },
      placements: group.design.items.map((item) => ({
        lineId: `${group.id}_${item.id}`,
        xMm: item.xMm,
        yMm: item.yMm,
      })),
      framedPieces: priced?.framedPieces ?? 0,
      subtotalMinor: priced?.subtotalMinor ?? 0,
      discountBps: priced?.discountBps ?? 0,
      discountMinor: priced?.discountMinor ?? 0,
      totalMinor: (priced?.subtotalMinor ?? 0) - (priced?.discountMinor ?? 0),
      nextTier: priced?.nextTier ?? null,
    };
  });

  return {
    version: cart.version,
    count: countPieces(cart.lines),
    empty: cart.lines.length === 0,
    mode: snapshot.settings.mode,
    lines,
    groups,
    totals: {
      subtotalMinor: quote.subtotalMinor,
      wallDiscountMinor: quote.wallDiscountMinor,
      shippingMinor: quote.shippingMinor,
      totalMinor: quote.totalMinor,
    },
    hasErrors: quote.hasErrors || missing.size > 0,
  };
}
