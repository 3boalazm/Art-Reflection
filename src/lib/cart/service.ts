import "server-only";

import { randomUUID } from "node:crypto";

import { cookies } from "next/headers";

import { loadFreshSnapshot } from "@/lib/catalog/queries";
import { serverEnv } from "@/lib/env";
import { hashToken, newToken } from "@/lib/security/tokens";

import { sharedMemoryCartRepository } from "./adapters/memory";
import { createCartCore, type CartCore, type CartOutcome } from "./core";
import type { CartRepository } from "./port";
import type { CartView } from "./view";

/**
 * Wires the cart's use cases to this deployment: the configured data
 * backend and the visitor's cart cookie. The token in the cookie is random
 * and HttpOnly; only its hash is stored (08 §9 "Guests").
 */

export const CART_COOKIE = "ar_cart";
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

export async function cartRepository(): Promise<CartRepository> {
  if (serverEnv.DATA_BACKEND === "memory") {
    return sharedMemoryCartRepository();
  }
  const { payloadCartRepository } = await import("./adapters/payload");
  return payloadCartRepository;
}

export async function cartCore(): Promise<CartCore> {
  return createCartCore({
    carts: await cartRepository(),
    loadSnapshot: loadFreshSnapshot,
    newId: () => randomUUID(),
    newToken,
    hashToken,
    now: () => new Date().toISOString(),
  });
}

export async function readCartToken(): Promise<string | null> {
  return (await cookies()).get(CART_COOKIE)?.value ?? null;
}

/** Stores a newly created cart's token. Only callable from a route handler or server action. */
export async function persistCartToken(outcome: CartOutcome): Promise<CartView> {
  if (outcome.newToken) {
    (await cookies()).set(CART_COOKIE, outcome.newToken, {
      httpOnly: true,
      secure: serverEnv.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: THIRTY_DAYS_SECONDS,
    });
  }
  return outcome.view;
}

/** The current visitor's cart, priced now. Safe to call from a Server Component (it never writes a cookie). */
export async function getCartView(): Promise<CartView> {
  return (await cartCore()).view(await readCartToken());
}
