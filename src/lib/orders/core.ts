import { ApiError } from "@/lib/api/errors";
import type { CartRepository } from "@/lib/cart/port";
import type { Cart } from "@/lib/cart/types";
import { buildCartView, quoteCart, type CartView } from "@/lib/cart/view";
import type { CatalogSnapshot } from "@/lib/catalog/port";
import type { CheckoutInput } from "@/lib/checkout/schema";
import { findGovernorate } from "@/lib/geo/governorates";

import type { OrderRepository } from "./port";
import { INITIAL_REQUEST_STATE, planTransition } from "./transitions";
import { stateLabel, type Order, type OrderEvent, type OrderLine, type OrderState, type StoredOrder } from "./types";

/**
 * Placing an order (08 §5), with every dependency passed in. The browser
 * sends what the customer chose and the total they saw; everything that
 * costs money is recomputed here from a fresh read of the catalog.
 */

export interface OrderDeps {
  orders: OrderRepository;
  carts: CartRepository;
  loadSnapshot(): Promise<CatalogSnapshot>;
  newToken(): string;
  hashToken(token: string): string;
  /** SHA-256 of the request, to tell a retry from a reused key. */
  hashRequest(input: string): string;
  now(): string;
}

export interface PlacedOrder {
  order: Order;
  /** The order's access token for the cookie. Null on a replay: the first response carried it. */
  accessToken: string | null;
  replayed: boolean;
}

/** Strips what only the server may see. */
export function toPublicOrder(stored: StoredOrder): Order {
  const { accessTokenHash, idempotencyKey, idempotencyRequestHash, cartId, ...order } = stored;
  void accessTokenHash;
  void idempotencyKey;
  void idempotencyRequestHash;
  void cartId;
  return order;
}

function requestHashOf(input: CheckoutInput, deps: OrderDeps): string {
  const { idempotencyKey, ...rest } = input;
  void idempotencyKey;
  return deps.hashRequest(JSON.stringify(rest));
}

export function createOrderCore(deps: OrderDeps) {
  async function placeOrder(cartToken: string | null, input: CheckoutInput): Promise<PlacedOrder> {
    const requestHash = requestHashOf(input, deps);

    // A retry of the same submit returns the same order; the key with a different body is a mistake (08 §5).
    const replay = async (): Promise<PlacedOrder | null> => {
      const existing = await deps.orders.findByIdempotencyKey(input.idempotencyKey);
      if (!existing) {
        return null;
      }
      if (existing.idempotencyRequestHash !== requestHash) {
        throw new ApiError("IDEMPOTENCY_KEY_REUSED", { extra: { orderNumber: existing.number } });
      }
      return { order: toPublicOrder(existing), accessToken: null, replayed: true };
    };

    const earlier = await replay();
    if (earlier) {
      return earlier;
    }

    const cart: Cart | null = cartToken ? await deps.carts.findByTokenHash(deps.hashToken(cartToken)) : null;
    if (!cart) {
      throw new ApiError("CART_EMPTY");
    }
    if (cart.status === "converted") {
      throw new ApiError("CART_ALREADY_ORDERED", { extra: { orderNumber: cart.orderNumber } });
    }
    if (cart.lines.length === 0) {
      throw new ApiError("CART_EMPTY");
    }

    const snapshot = await deps.loadSnapshot();
    const now = deps.now();
    const governorate = findGovernorate(input.address.governorate);
    if (!governorate) {
      throw new ApiError("VALIDATION_FAILED", {
        fields: [{ field: "address.governorate", code: "INVALID_GOVERNORATE" }],
      });
    }

    const { quote, missing } = quoteCart(cart, snapshot, { now, governorateCode: governorate.code });
    const view: CartView = buildCartView(cart, snapshot, { now, governorateCode: governorate.code });
    if (quote.hasErrors || missing.size > 0) {
      throw new ApiError("PIECE_UNAVAILABLE", { extra: { cart: view } });
    }
    // The customer agrees to a total; if ours differs they see the new one before anything is placed (D16).
    if (quote.totalMinor !== input.expectedTotalMinor) {
      throw new ApiError("PRICE_CHANGED", { extra: { cart: view } });
    }

    const bySlug = new Map(snapshot.artworks.map((artwork) => [artwork.slug, artwork]));
    const lines: OrderLine[] = quote.lines.map((line, index) => {
      const cartLine = cart.lines.find((item) => item.id === line.id);
      const artwork = cartLine ? bySlug.get(cartLine.artworkSlug) : undefined;
      if (!line.ok || !cartLine || !artwork) {
        throw new ApiError("PIECE_UNAVAILABLE", { extra: { cart: view } });
      }
      return {
        lineNo: index + 1,
        artworkSlug: artwork.slug,
        artworkCode: artwork.code,
        title: artwork.title,
        sku: line.sku,
        config: line.resolved.config,
        resolved: line.resolved,
        quantity: line.quantity,
        unitPriceMinor: line.unitPriceMinor,
        wallDiscountMinor: line.wallDiscountMinor,
        lineTotalMinor: line.lineTotalMinor,
        wallGroupId: line.groupId,
        parcelClass: line.resolved.parcelClass,
      };
    });

    const accessToken = deps.newToken();
    const number = await deps.orders.nextNumber();
    const order: StoredOrder = {
      number,
      ...INITIAL_REQUEST_STATE,
      // No provider is connected and no method was offered: both are agreed when staff confirm.
      paymentMethod: "unset",
      paymentStatus: "unpaid",
      storeMode: snapshot.settings.mode,
      contact: { name: input.contact.name, phoneE164: input.contact.phone, email: input.contact.email },
      shippingAddress: {
        governorateCode: governorate.code,
        governorateName: governorate.name,
        zoneCode: governorate.zoneCode,
        city: input.address.city,
        street: input.address.street,
        building: input.address.building,
        floor: input.address.floor,
        apartment: input.address.apartment,
        landmark: input.address.landmark,
      },
      locale: input.locale,
      subtotalMinor: quote.subtotalMinor,
      wallDiscountMinor: quote.wallDiscountMinor,
      promoDiscountMinor: quote.promoDiscountMinor,
      shippingMinor: quote.shippingMinor ?? 0,
      shippingPending: quote.shippingMinor === null,
      codFeeMinor: quote.codFeeMinor,
      taxMinor: quote.taxMinor,
      totalMinor: quote.totalMinor,
      currency: "EGP",
      lines,
      wallGroups: cart.groups.map((group) => {
        const priced = quote.groups.find((item) => item.id === group.id);
        return {
          id: group.id,
          name: group.name,
          design: group.design,
          discountBps: priced?.discountBps ?? 0,
          discountMinor: priced?.discountMinor ?? 0,
        };
      }),
      customerNote: input.note,
      placedAt: now,
      accessTokenHash: deps.hashToken(accessToken),
      idempotencyKey: input.idempotencyKey,
      idempotencyRequestHash: requestHash,
      cartId: cart.id,
    };

    const event: OrderEvent = {
      type: "status",
      from: null,
      to: stateLabel(order),
      actor: { type: "customer" },
      reason: null,
      createdAt: now,
    };

    const created = await deps.orders.createFromCart({ order, event, expectedCartVersion: cart.version });
    if (created.ok) {
      return { order: toPublicOrder(order), accessToken, replayed: false };
    }

    switch (created.reason) {
      case "DUPLICATE_KEY": {
        // A concurrent duplicate of this same submit won the race: answer with its order.
        const winner = await replay();
        if (winner) {
          return winner;
        }
        throw new ApiError("INTERNAL");
      }
      case "CART_CONVERTED": {
        const latest = cartToken ? await deps.carts.findByTokenHash(deps.hashToken(cartToken)) : null;
        throw new ApiError("CART_ALREADY_ORDERED", { extra: { orderNumber: latest?.orderNumber ?? null } });
      }
      case "CART_CHANGED":
        throw new ApiError("CART_CHANGED");
    }
  }

  /**
   * The only way an order's status changes (CLAUDE.md, 06 §9): checked
   * against the transition map, written together with its event, and a
   * repeat of a move someone already made is a quiet no-op.
   */
  async function transition(
    number: number,
    next: OrderState,
    actor: OrderEvent["actor"],
    reason: string | null = null,
  ): Promise<{ changed: boolean; state: OrderState }> {
    const stored = await deps.orders.findByNumber(number);
    if (!stored) {
      throw new ApiError("NOT_FOUND");
    }
    const current: OrderState = { status: stored.status, pendingStep: stored.pendingStep };
    const plan = planTransition(current, next);
    if (plan.kind === "noop") {
      return { changed: false, state: current };
    }
    if (plan.kind === "illegal") {
      throw new ApiError("VALIDATION_FAILED", { fields: [{ field: "status", code: "ILLEGAL_TRANSITION" }] });
    }
    const event: OrderEvent = {
      type: "status",
      from: stateLabel(current),
      to: stateLabel(next),
      actor,
      reason,
      createdAt: deps.now(),
    };
    const applied = await deps.orders.applyTransition(number, current, next, event);
    if (!applied) {
      // It moved under us. If it landed where we were going, that is success; otherwise report the conflict.
      const latest = await deps.orders.findByNumber(number);
      const state: OrderState = latest ? { status: latest.status, pendingStep: latest.pendingStep } : current;
      if (planTransition(state, next).kind === "noop") {
        return { changed: false, state };
      }
      throw new ApiError("CART_CHANGED");
    }
    return { changed: true, state: next };
  }

  return { placeOrder, transition };
}

export type OrderCore = ReturnType<typeof createOrderCore>;
