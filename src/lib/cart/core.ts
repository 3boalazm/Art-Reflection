import { ApiError } from "@/lib/api/errors";
import type { CatalogSnapshot } from "@/lib/catalog/port";
import { toArtworkRef } from "@/lib/catalog/refs";
import { priceConfiguration, resolveConfiguration } from "@/lib/pricing/resolve";
import type { Config } from "@/lib/pricing/types";
import type { Result } from "@/lib/types";
import { blocksCart, toPlaced, validateDesign, type Issue, type Placed, type WallDesign } from "@/lib/walls";

import {
  addLine,
  addWallGroup,
  removeGroup,
  removeLine,
  setQuantity,
  type CartEditError,
} from "./operations";
import type { CartRepository } from "./port";
import type { Cart } from "./types";
import { EMPTY_CART_VIEW, buildCartView, type CartView } from "./view";

/**
 * The cart's use cases, with every dependency passed in so they run the
 * same against the database, process memory or a test double. The wiring
 * to cookies and the configured backend lives in `service.ts`.
 *
 * Writes are optimistic (06 §6 asks for a row lock; a version check gives
 * the same guarantee without holding a connection): load, edit, save only
 * if the version is unchanged, retry a few times when it moved.
 */

export interface CartDeps {
  carts: CartRepository;
  /** A fresh read for writes: the authoritative quote never comes from a cache (08 §4). */
  loadSnapshot(): Promise<CatalogSnapshot>;
  newId(): string;
  newToken(): string;
  hashToken(token: string): string;
  now(): string;
}

export interface CartOutcome {
  view: CartView;
  /** Set when a cart was created: the caller must store it in the cart cookie. */
  newToken: string | null;
}

const SAVE_ATTEMPTS = 4;

function editError(error: CartEditError): ApiError {
  switch (error) {
    case "CART_FULL":
    case "TOO_MANY_WALLS":
      return new ApiError("CART_LIMIT", { extra: { reason: error } });
    case "QUANTITY_OUT_OF_RANGE":
      return new ApiError("VALIDATION_FAILED", { fields: [{ field: "quantity", code: "OUT_OF_RANGE" }] });
    case "LINE_IN_GROUP":
      return new ApiError("VALIDATION_FAILED", { fields: [{ field: "lineId", code: "LINE_IN_GROUP" }] });
    case "LINE_NOT_FOUND":
    case "GROUP_NOT_FOUND":
      return new ApiError("NOT_FOUND");
    case "WALL_EMPTY":
      return new ApiError("WALL_INVALID", { extra: { issues: [] } });
  }
}

export function createCartCore(deps: CartDeps) {
  async function findActive(token: string | null): Promise<Cart | null> {
    if (!token) {
      return null;
    }
    const cart = await deps.carts.findByTokenHash(deps.hashToken(token));
    // A converted cart is an order now; the visitor starts a new one.
    return cart && cart.status === "active" ? cart : null;
  }

  async function view(token: string | null): Promise<CartView> {
    const snapshot = await deps.loadSnapshot();
    const cart = await findActive(token);
    return cart ? buildCartView(cart, snapshot, { now: deps.now() }) : EMPTY_CART_VIEW(snapshot.settings.mode);
  }

  async function mutate(
    token: string | null,
    snapshot: CatalogSnapshot,
    edit: (cart: Cart) => Result<Pick<Cart, "lines" | "groups">, CartEditError>,
    options: { createIfMissing: boolean },
  ): Promise<CartOutcome> {
    let newToken: string | null = null;

    for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt += 1) {
      let cart = await findActive(newToken ?? token);
      if (!cart) {
        if (!options.createIfMissing) {
          throw new ApiError("NOT_FOUND");
        }
        newToken = deps.newToken();
        cart = await deps.carts.create(deps.hashToken(newToken));
      }

      const edited = edit(cart);
      if (!edited.ok) {
        throw editError(edited.error);
      }

      const saved = await deps.carts.save({ ...cart, ...edited.value }, cart.version);
      if (saved) {
        return { view: buildCartView(saved, snapshot, { now: deps.now() }), newToken };
      }
    }
    throw new ApiError("CART_CHANGED");
  }

  function assertSellable(snapshot: CatalogSnapshot, artworkSlug: string, config: Config): void {
    const artwork = snapshot.artworks.find((item) => item.slug === artworkSlug);
    if (!artwork) {
      throw new ApiError("PIECE_UNAVAILABLE", { extra: { artworkSlug } });
    }
    const ref = toArtworkRef(artwork);
    const resolved = resolveConfiguration(ref, config, snapshot.reference);
    if (!resolved.ok) {
      throw new ApiError("VALIDATION_FAILED", { fields: [{ field: "config", code: resolved.error }] });
    }
    const priced = priceConfiguration(ref, config, snapshot.reference);
    if (!priced.ok) {
      throw new ApiError("PIECE_UNAVAILABLE", { extra: { artworkSlug, reason: priced.error } });
    }
  }

  return {
    view,
    /** For checkout: the active cart itself, not just its view. */
    findActive,

    async addLine(
      token: string | null,
      input: { artworkSlug: string; config: Config; quantity: number },
    ): Promise<CartOutcome> {
      const snapshot = await deps.loadSnapshot();
      assertSellable(snapshot, input.artworkSlug, input.config);
      const id = deps.newId();
      return mutate(token, snapshot, (cart) => addLine(cart, { id, ...input }), { createIfMissing: true });
    },

    async setQuantity(token: string | null, lineId: string, quantity: number): Promise<CartOutcome> {
      const snapshot = await deps.loadSnapshot();
      return mutate(token, snapshot, (cart) => setQuantity(cart, lineId, quantity), { createIfMissing: false });
    },

    async removeLine(token: string | null, lineId: string): Promise<CartOutcome> {
      const snapshot = await deps.loadSnapshot();
      return mutate(token, snapshot, (cart) => removeLine(cart, lineId), { createIfMissing: false });
    },

    /**
     * Adds a composed wall as one group (04 §10). The design is re-validated
     * here: sizes come from `resolveConfiguration()`, never from the browser,
     * and a design with a blocking issue (overlap, outside the wall, an
     * unavailable piece) is refused with the issues.
     */
    async addWall(token: string | null, input: { name: string; design: WallDesign }): Promise<CartOutcome> {
      const snapshot = await deps.loadSnapshot();
      const placed: Placed[] = [];
      const issues: Issue[] = [];
      for (const item of input.design.items) {
        const artwork = snapshot.artworks.find((entry) => entry.slug === item.artworkSlug);
        const ref = artwork ? toArtworkRef(artwork) : null;
        const resolved = ref ? resolveConfiguration(ref, item.config, snapshot.reference) : null;
        const priced = ref ? priceConfiguration(ref, item.config, snapshot.reference) : null;
        if (!resolved?.ok || !priced?.ok) {
          issues.push({ code: "UNAVAILABLE", severity: "error", itemIds: [item.id] });
          continue;
        }
        placed.push(toPlaced(item, resolved.value.outer));
      }
      issues.push(...validateDesign(placed, input.design.wall));

      if (input.design.items.length === 0 || blocksCart(issues)) {
        throw new ApiError("WALL_INVALID", { extra: { issues: issues.filter((issue) => issue.severity === "error") } });
      }

      const groupId = deps.newId();
      return mutate(
        token,
        snapshot,
        (cart) => addWallGroup(cart, { groupId, name: input.name, design: input.design }),
        { createIfMissing: true },
      );
    },

    async removeGroup(token: string | null, groupId: string): Promise<CartOutcome> {
      const snapshot = await deps.loadSnapshot();
      return mutate(token, snapshot, (cart) => removeGroup(cart, groupId), { createIfMissing: false });
    },
  };
}

export type CartCore = ReturnType<typeof createCartCore>;
