import type { Config } from "@/lib/pricing/types";
import type { WallDesign } from "@/lib/walls/types";

/**
 * A cart stores what was chosen, never what it costs (06 §6, D16): prices
 * are computed on read by `src/lib/pricing` and re-checked at checkout.
 */
export interface CartLine {
  id: string;
  artworkSlug: string;
  config: Config;
  /** 1-10. Always 1 for a line that belongs to a wall group. */
  quantity: number;
  groupId: string | null;
}

/** One "add the whole wall to cart" from the Wall Studio (04 §10). */
export interface CartGroup {
  id: string;
  source: "studio";
  name: string;
  /** The design as composed. Item ids in the design are the ids of this group's cart lines. */
  design: WallDesign;
}

export type CartStatus = "active" | "converted";

export interface Cart {
  /** Storage id. Never leaves the server. */
  id: string;
  status: CartStatus;
  /** Incremented on every change; writes are refused when it moved (optimistic concurrency). */
  version: number;
  lines: CartLine[];
  groups: CartGroup[];
  /** Set when the cart became an order. */
  orderNumber: number | null;
  updatedAt: string;
}

export const CART_LIMITS = {
  maxQuantity: 10,
  maxLines: 40,
  maxGroups: 6,
} as const;
