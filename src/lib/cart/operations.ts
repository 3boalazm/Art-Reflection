import type { Config } from "@/lib/pricing/types";
import type { WallDesign } from "@/lib/walls/types";
import type { Result } from "@/lib/types";

import { CART_LIMITS, type Cart, type CartGroup, type CartLine } from "./types";

/**
 * Pure cart edits. Each returns the next `lines`/`groups` or says why not;
 * the service decides what to do with a refusal and persists the result.
 * Ids are passed in so these stay deterministic and testable.
 */

export type CartEditError =
  | "CART_FULL"
  | "LINE_NOT_FOUND"
  | "GROUP_NOT_FOUND"
  | "QUANTITY_OUT_OF_RANGE"
  | "LINE_IN_GROUP"
  | "TOO_MANY_WALLS"
  | "WALL_EMPTY";

type Edit = Result<Pick<Cart, "lines" | "groups">, CartEditError>;

const sameConfig = (a: Config, b: Config) => a.size === b.size && a.frame === b.frame && a.mount === b.mount;

export function addLine(
  cart: Pick<Cart, "lines" | "groups">,
  input: { id: string; artworkSlug: string; config: Config; quantity: number },
): Edit {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > CART_LIMITS.maxQuantity) {
    return { ok: false, error: "QUANTITY_OUT_OF_RANGE" };
  }

  // The same work in the same configuration is one line with a higher quantity.
  const existing = cart.lines.find(
    (line) => line.groupId === null && line.artworkSlug === input.artworkSlug && sameConfig(line.config, input.config),
  );
  if (existing) {
    const quantity = Math.min(existing.quantity + input.quantity, CART_LIMITS.maxQuantity);
    return {
      ok: true,
      value: {
        groups: cart.groups,
        lines: cart.lines.map((line) => (line.id === existing.id ? { ...line, quantity } : line)),
      },
    };
  }

  if (cart.lines.length >= CART_LIMITS.maxLines) {
    return { ok: false, error: "CART_FULL" };
  }
  const line: CartLine = {
    id: input.id,
    artworkSlug: input.artworkSlug,
    config: input.config,
    quantity: input.quantity,
    groupId: null,
  };
  return { ok: true, value: { groups: cart.groups, lines: [...cart.lines, line] } };
}

export function setQuantity(cart: Pick<Cart, "lines" | "groups">, lineId: string, quantity: number): Edit {
  const line = cart.lines.find((item) => item.id === lineId);
  if (!line) {
    return { ok: false, error: "LINE_NOT_FOUND" };
  }
  // A wall is bought as composed: its pieces are removed with the wall, not resized one by one.
  if (line.groupId !== null) {
    return { ok: false, error: "LINE_IN_GROUP" };
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > CART_LIMITS.maxQuantity) {
    return { ok: false, error: "QUANTITY_OUT_OF_RANGE" };
  }
  return {
    ok: true,
    value: {
      groups: cart.groups,
      lines: cart.lines.map((item) => (item.id === lineId ? { ...item, quantity } : item)),
    },
  };
}

export function removeLine(cart: Pick<Cart, "lines" | "groups">, lineId: string): Edit {
  const line = cart.lines.find((item) => item.id === lineId);
  if (!line) {
    return { ok: false, error: "LINE_NOT_FOUND" };
  }
  if (line.groupId !== null) {
    return { ok: false, error: "LINE_IN_GROUP" };
  }
  return { ok: true, value: { groups: cart.groups, lines: cart.lines.filter((item) => item.id !== lineId) } };
}

export function addWallGroup(
  cart: Pick<Cart, "lines" | "groups">,
  input: { groupId: string; name: string; design: WallDesign },
): Edit {
  if (input.design.items.length === 0) {
    return { ok: false, error: "WALL_EMPTY" };
  }
  if (cart.groups.length >= CART_LIMITS.maxGroups) {
    return { ok: false, error: "TOO_MANY_WALLS" };
  }
  if (cart.lines.length + input.design.items.length > CART_LIMITS.maxLines) {
    return { ok: false, error: "CART_FULL" };
  }

  const group: CartGroup = { id: input.groupId, source: "studio", name: input.name, design: input.design };
  const lines: CartLine[] = input.design.items.map((item) => ({
    id: `${input.groupId}_${item.id}`,
    artworkSlug: item.artworkSlug,
    config: item.config,
    quantity: 1,
    groupId: input.groupId,
  }));
  return { ok: true, value: { groups: [...cart.groups, group], lines: [...cart.lines, ...lines] } };
}

export function removeGroup(cart: Pick<Cart, "lines" | "groups">, groupId: string): Edit {
  if (!cart.groups.some((group) => group.id === groupId)) {
    return { ok: false, error: "GROUP_NOT_FOUND" };
  }
  return {
    ok: true,
    value: {
      groups: cart.groups.filter((group) => group.id !== groupId),
      lines: cart.lines.filter((line) => line.groupId !== groupId),
    },
  };
}

export function countPieces(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
