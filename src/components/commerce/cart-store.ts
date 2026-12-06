"use client";

import { useEffect, useSyncExternalStore } from "react";

import { apiRequest, type ApiProblem } from "@/lib/api/client";
import type { AddLineInput, AddWallInput } from "@/lib/cart/schema";
import type { CartView } from "@/lib/cart/view";

/**
 * The cart as this tab knows it. The server owns the cart and every price
 * in it (D16); this store holds the last view it returned, applies each
 * change by asking the server, and tells other tabs to re-read.
 */
export type CartStatus = "idle" | "loading" | "ready" | "error";

interface CartState {
  view: CartView | null;
  status: CartStatus;
}

let state: CartState = { view: null, status: "idle" };
const SERVER_STATE: CartState = { view: null, status: "idle" };
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function emit(next: CartState) {
  state = next;
  for (const listener of listeners) {
    listener();
  }
}

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel("ar-cart");
    channel.onmessage = () => {
      void refreshCart();
    };
  }
  return channel;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  getChannel();
  return () => {
    listeners.delete(listener);
  };
}

export type CartActionResult = { ok: true; view: CartView } | { ok: false; problem: ApiProblem };

function settle(result: Awaited<ReturnType<typeof apiRequest<CartView>>>, broadcast: boolean): CartActionResult {
  if (result.ok) {
    emit({ view: result.data, status: "ready" });
    if (broadcast) {
      getChannel()?.postMessage("changed");
    }
    return { ok: true, view: result.data };
  }
  // A 409 that carries the cart (a price or availability change) is still the newest truth.
  const carried = result.problem.cart as CartView | undefined;
  if (carried) {
    emit({ view: carried, status: "ready" });
  }
  return { ok: false, problem: result.problem };
}

export async function refreshCart(): Promise<void> {
  if (state.status === "idle") {
    emit({ ...state, status: "loading" });
  }
  const result = await apiRequest<CartView>("GET", "/api/cart");
  if (result.ok) {
    emit({ view: result.data, status: "ready" });
  } else if (state.view === null) {
    emit({ view: null, status: "error" });
  }
}

/** Seeds the store from a view the server already rendered (the cart and checkout pages). */
export function hydrateCart(view: CartView): void {
  if (state.view === null || view.version >= state.view.version) {
    emit({ view, status: "ready" });
  }
}

export const cartActions = {
  addLine: async (input: AddLineInput) =>
    settle(await apiRequest<CartView>("POST", "/api/cart/lines", input), true),
  setQuantity: async (lineId: string, quantity: number) =>
    settle(await apiRequest<CartView>("PATCH", `/api/cart/lines/${encodeURIComponent(lineId)}`, { quantity }), true),
  removeLine: async (lineId: string) =>
    settle(await apiRequest<CartView>("DELETE", `/api/cart/lines/${encodeURIComponent(lineId)}`), true),
  addWall: async (input: AddWallInput) =>
    settle(await apiRequest<CartView>("POST", "/api/cart/walls", input), true),
  removeGroup: async (groupId: string) =>
    settle(await apiRequest<CartView>("DELETE", `/api/cart/groups/${encodeURIComponent(groupId)}`), true),
};

/** The cart for a component. The first subscriber triggers the one read. */
export function useCart(): CartState {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );
  useEffect(() => {
    if (state.status === "idle") {
      void refreshCart();
    }
  }, []);
  return snapshot;
}
