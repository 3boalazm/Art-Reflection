import "server-only";

import { cookies } from "next/headers";

import { cartRepository, readCartToken } from "@/lib/cart/service";
import { loadFreshSnapshot } from "@/lib/catalog/queries";
import type { CheckoutInput } from "@/lib/checkout/schema";
import { normalizeEgyptMobile } from "@/lib/checkout/phone";
import { serverEnv } from "@/lib/env";
import { maskPhone } from "@/lib/format/mask";
import { logger } from "@/lib/observability/logger";
import { hashToken, hmacHex, newToken, safeEqualHex, sha256Hex } from "@/lib/security/tokens";

import { sharedMemoryOrderRepository } from "./adapters/memory";
import { createOrderCore, toPublicOrder } from "./core";
import type { OrderRepository } from "./port";
import type { Order, StoredOrder } from "./types";

/**
 * Wires order placement and order access to this deployment.
 *
 * An order page opens only for someone who holds the order's access token
 * (set as an HttpOnly cookie when the order is placed) or who can give the
 * mobile number on the order (06 §7 `accessTokenHash`). A sequential order
 * number alone never reveals an order.
 */

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;
const accessCookieName = (number: number) => `ar_order_${number}`;

async function orderRepository(): Promise<OrderRepository> {
  if (serverEnv.DATA_BACKEND === "memory") {
    return sharedMemoryOrderRepository();
  }
  const { payloadOrderRepository } = await import("./adapters/payload");
  return payloadOrderRepository;
}

async function setAccessCookie(number: number, value: string): Promise<void> {
  (await cookies()).set(accessCookieName(number), value, {
    httpOnly: true,
    secure: serverEnv.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: THIRTY_DAYS_SECONDS,
  });
}

/** A phone-verified grant: bound to this order's token hash, so it dies if the token is ever rotated. */
const phoneGrant = (order: StoredOrder) =>
  `p.${hmacHex(serverEnv.PAYLOAD_SECRET, `${order.number}.${order.accessTokenHash}`)}`;

function holdsAccess(order: StoredOrder, cookieValue: string | undefined): boolean {
  if (!cookieValue) {
    return false;
  }
  if (cookieValue.startsWith("p.")) {
    return safeEqualHex(cookieValue, phoneGrant(order));
  }
  return safeEqualHex(hashToken(cookieValue), order.accessTokenHash);
}

export async function placeOrder(input: CheckoutInput): Promise<Order> {
  const core = createOrderCore({
    orders: await orderRepository(),
    carts: await cartRepository(),
    loadSnapshot: loadFreshSnapshot,
    newToken,
    hashToken,
    hashRequest: sha256Hex,
    now: () => new Date().toISOString(),
  });

  const placed = await core.placeOrder(await readCartToken(), input);
  if (placed.accessToken) {
    await setAccessCookie(placed.order.number, placed.accessToken);
    logger.info(
      {
        orderNumber: placed.order.number,
        storeMode: placed.order.storeMode,
        lines: placed.order.lines.length,
        totalMinor: placed.order.totalMinor,
        phone: maskPhone(placed.order.contact.phoneE164),
      },
      "order request placed",
    );
  }
  return placed.order;
}

export type OrderAccess = { state: "granted"; order: Order } | { state: "locked" };

/**
 * The order, for whoever is looking at it. Unknown numbers and orders the
 * viewer can't open answer the same `locked`, so numbers can't be probed.
 */
export async function getOrderForViewer(number: number): Promise<OrderAccess> {
  if (!Number.isSafeInteger(number) || number <= 0) {
    return { state: "locked" };
  }
  const stored = await (await orderRepository()).findByNumber(number);
  if (!stored) {
    return { state: "locked" };
  }
  const cookieValue = (await cookies()).get(accessCookieName(number))?.value;
  return holdsAccess(stored, cookieValue) ? { state: "granted", order: toPublicOrder(stored) } : { state: "locked" };
}

/** Opens an order with the mobile number on it. Only callable from a server action or route handler. */
export async function unlockOrderWithPhone(number: number, phoneInput: string): Promise<boolean> {
  const phone = normalizeEgyptMobile(phoneInput);
  if (!phone || !Number.isSafeInteger(number) || number <= 0) {
    return false;
  }
  const stored = await (await orderRepository()).findByNumber(number);
  if (!stored || !safeEqualHex(sha256Hex(stored.contact.phoneE164), sha256Hex(phone))) {
    return false;
  }
  await setAccessCookie(number, phoneGrant(stored));
  return true;
}
