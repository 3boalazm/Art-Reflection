/**
 * Cart pricing (06 §11). `priceCart` is pure and deterministic: it runs the
 * same on the client (display) and on the server (truth), and the server
 * never accepts a price from the client (D16). The clock comes in as `now`.
 *
 * Not implemented yet, and returned as 0 so the `Quote` shape is final:
 * promo codes (step 3), the COD fee (step 5) and tax (step 6, Q13). Wall
 * groups use the tiered bundle rules only; a curated wall's fixed set
 * discount is not part of this module yet.
 */
import { priceConfiguration, resolveConfiguration, roundHalfUp } from "./resolve";
import type {
  CartLineInput,
  ParcelClass,
  Parcels,
  PriceCartInput,
  Quote,
  QuoteGroup,
  QuoteLine,
  QuoteLineError,
  QuoteNextTier,
  ReferenceData,
  ResolvedConfiguration,
  ShippingInput,
  WallBundleRule,
} from "./types";

const BPS = 10_000;

/** Pieces of one class that fit in a parcel (placeholder until Q7). Classes are not mixed. */
export const PARCEL_CAPACITY: Record<ParcelClass, number> = { S: 3, M: 2, L: 1 };

export function estimateParcels(lines: readonly { parcelClass: ParcelClass; quantity: number }[]): Parcels {
  const pieces = { S: 0, M: 0, L: 0 };
  for (const line of lines) {
    pieces[line.parcelClass] += line.quantity;
  }
  const S = Math.ceil(pieces.S / PARCEL_CAPACITY.S);
  const M = Math.ceil(pieces.M / PARCEL_CAPACITY.M);
  const L = Math.ceil(pieces.L / PARCEL_CAPACITY.L);
  return { S, M, L, count: S + M + L, pieces };
}

/**
 * Splits `totalMinor` across `weights` in proportion, by the largest-remainder
 * method: every share is floored, then the piasters left over go one each to
 * the largest remainders (earlier lines first on a tie). The shares always
 * sum to `totalMinor`, and none exceeds its weight while the total doesn't
 * exceed the weights' sum. BigInt keeps `total × weight` exact.
 */
export function allocateProportionally(totalMinor: number, weights: readonly number[]): number[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalMinor <= 0 || weightSum <= 0) {
    return weights.map(() => 0);
  }
  const total = BigInt(totalMinor);
  const divisor = BigInt(weightSum);
  const parts = weights.map((weight, index) => {
    const exact = total * BigInt(weight);
    return { index, share: Number(exact / divisor), remainder: exact % divisor };
  });

  const shares = parts.map((part) => part.share);
  let left = totalMinor - shares.reduce((sum, share) => sum + share, 0);
  const byRemainder = [...parts].sort((a, b) =>
    a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1,
  );
  for (const part of byRemainder) {
    if (left <= 0) break;
    shares[part.index] = (shares[part.index] ?? 0) + 1;
    left -= 1;
  }
  return shares;
}

// A rule with a date window is skipped when a date can't be read: an
// unreadable clock must not hand out a discount.
function isLive(rule: WallBundleRule, nowMs: number): boolean {
  if (!rule.active || rule.discountBps <= 0) return false;
  if (rule.startsAt !== null && !(Date.parse(rule.startsAt) <= nowMs)) return false;
  if (rule.endsAt !== null && !(nowMs < Date.parse(rule.endsAt))) return false;
  return true;
}

/** The best live rule whose minimum is met, and the next better one to nudge toward. */
function pickBundleRule(
  framedPieces: number,
  liveRules: readonly WallBundleRule[],
): { discountBps: number; nextTier: QuoteNextTier | null } {
  let discountBps = 0;
  for (const rule of liveRules) {
    if (rule.minFramedPieces <= framedPieces && rule.discountBps > discountBps) discountBps = rule.discountBps;
  }

  let next: WallBundleRule | null = null;
  for (const rule of liveRules) {
    if (rule.minFramedPieces <= framedPieces || rule.discountBps <= discountBps) continue;
    const closer =
      next === null ||
      rule.minFramedPieces < next.minFramedPieces ||
      (rule.minFramedPieces === next.minFramedPieces && rule.discountBps > next.discountBps);
    if (closer) next = rule;
  }

  return {
    discountBps,
    nextTier:
      next === null
        ? null
        : {
            minFramedPieces: next.minFramedPieces,
            discountBps: next.discountBps,
            piecesNeeded: next.minFramedPieces - framedPieces,
          },
  };
}

type PricedLine =
  | { ok: true; resolved: ResolvedConfiguration; unitPriceMinor: number; lineSubtotalMinor: number }
  | { ok: false; error: QuoteLineError; resolved: ResolvedConfiguration | null };

function priceLine(line: CartLineInput, ref: ReferenceData): PricedLine {
  if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
    return { ok: false, error: "INVALID_QUANTITY", resolved: null };
  }
  const resolved = resolveConfiguration(line.artwork, line.config, ref);
  if (!resolved.ok) {
    return { ok: false, error: resolved.error, resolved: null };
  }
  const priced = priceConfiguration(line.artwork, line.config, ref);
  if (!priced.ok) {
    return { ok: false, error: priced.error, resolved: resolved.value };
  }
  return {
    ok: true,
    resolved: resolved.value,
    unitPriceMinor: priced.unitPriceMinor,
    lineSubtotalMinor: priced.unitPriceMinor * line.quantity,
  };
}

function deliveryFee(
  shipping: ShippingInput | null,
  parcels: Parcels,
  afterDiscountsMinor: number,
): number | null {
  if (shipping === null) return null;
  // Nothing to deliver: no fee for an empty cart.
  if (parcels.count === 0) return 0;
  if (shipping.freeOverMinor !== null && afterDiscountsMinor >= shipping.freeOverMinor) return 0;
  return shipping.feeMinor + (parcels.L > 0 ? shipping.largeItemSurchargeMinor : 0);
}

export function priceCart(input: PriceCartInput): Quote {
  const { ref } = input;
  const knownGroups = new Set(input.groups.map((group) => group.id));

  // 1. Unit price and line subtotal. A line naming an unknown group is priced as a single piece.
  const priced = input.lines.map((line) => ({
    line,
    groupId: line.groupId !== null && knownGroups.has(line.groupId) ? line.groupId : null,
    result: priceLine(line, ref),
  }));

  // 2. Wall groups: the best live bundle rule, allocated back to the group's lines.
  const nowMs = Date.parse(input.now);
  const liveRules = ref.bundleRules.filter((rule) => isLive(rule, nowMs));
  const discountByLine = priced.map(() => 0);
  const groups: QuoteGroup[] = [];

  for (const groupId of knownGroups) {
    const members: { index: number; subtotalMinor: number }[] = [];
    let framedPieces = 0;
    let subtotalMinor = 0;
    priced.forEach((entry, index) => {
      if (entry.groupId !== groupId || !entry.result.ok) return;
      members.push({ index, subtotalMinor: entry.result.lineSubtotalMinor });
      subtotalMinor += entry.result.lineSubtotalMinor;
      // Unframed prints count toward the subtotal but not toward the tier (04 §9).
      if (entry.line.config.frame !== null) framedPieces += entry.line.quantity;
    });

    const { discountBps, nextTier } = pickBundleRule(framedPieces, liveRules);
    // Rounding to whole pounds may not push a discount past what it discounts.
    const discountMinor = Math.min(
      subtotalMinor,
      roundHalfUp(subtotalMinor * discountBps, BPS, ref.settings.discountRoundingMinor),
    );
    const shares = allocateProportionally(
      discountMinor,
      members.map((member) => member.subtotalMinor),
    );
    members.forEach((member, position) => {
      discountByLine[member.index] = shares[position] ?? 0;
    });

    groups.push({ id: groupId, framedPieces, subtotalMinor, discountBps, discountMinor, nextTier });
  }

  const lines: QuoteLine[] = priced.map(({ line, groupId, result }, index) => {
    if (!result.ok) {
      return {
        id: line.id,
        ok: false,
        error: result.error,
        quantity: line.quantity,
        groupId,
        sku: result.resolved?.sku ?? null,
        resolved: result.resolved,
        unitPriceMinor: 0,
        lineSubtotalMinor: 0,
        wallDiscountMinor: 0,
        lineTotalMinor: 0,
      };
    }
    const wallDiscountMinor = discountByLine[index] ?? 0;
    return {
      id: line.id,
      ok: true,
      quantity: line.quantity,
      groupId,
      sku: result.resolved.sku,
      resolved: result.resolved,
      unitPriceMinor: result.unitPriceMinor,
      lineSubtotalMinor: result.lineSubtotalMinor,
      wallDiscountMinor,
      lineTotalMinor: result.lineSubtotalMinor - wallDiscountMinor,
    };
  });

  let subtotalMinor = 0;
  let wallDiscountMinor = 0;
  const shippable: { parcelClass: ParcelClass; quantity: number }[] = [];
  for (const line of lines) {
    if (!line.ok) continue;
    subtotalMinor += line.lineSubtotalMinor;
    wallDiscountMinor += line.wallDiscountMinor;
    shippable.push({ parcelClass: line.resolved.parcelClass, quantity: line.quantity });
  }

  // 3. Promo codes are out of scope for now: no code is read, nothing is deducted.
  const promoDiscountMinor = 0;
  // 4. Delivery: the zone's fee, its surcharge when any parcel is L, free from the threshold.
  const parcels = estimateParcels(shippable);
  const afterDiscountsMinor = subtotalMinor - wallDiscountMinor - promoDiscountMinor;
  const shippingMinor = deliveryFee(input.shipping, parcels, afterDiscountsMinor);
  // 5–6. COD fee and tax are 0 until the payment method and Q13 reach this module.
  const codFeeMinor = 0;
  const taxMinor = 0;

  return {
    lines,
    groups,
    subtotalMinor,
    wallDiscountMinor,
    promoDiscountMinor,
    shippingMinor,
    codFeeMinor,
    taxMinor,
    // 7. The same sum as the `orders` check constraint (06 §7).
    totalMinor: afterDiscountsMinor + (shippingMinor ?? 0) + codFeeMinor + taxMinor,
    parcels,
    hasErrors: lines.some((line) => !line.ok),
  };
}
