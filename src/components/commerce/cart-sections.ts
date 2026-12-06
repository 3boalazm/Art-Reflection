import type { CartGroupView, CartLineView, CartView } from "@/lib/cart/view";
import type { ArtworkImage } from "@/lib/catalog/types";
import type { Config, ResolvedConfiguration } from "@/lib/pricing/types";

/**
 * How the cart page reads a `CartView`: single pieces first, then each wall
 * with its own pieces. Pure, so the grouping and the wording choices are
 * tested without a browser.
 */
export interface WallSection {
  group: CartGroupView;
  lines: CartLineView[];
}

export interface CartSections {
  singles: CartLineView[];
  walls: WallSection[];
}

export function sectionCart(view: Pick<CartView, "lines" | "groups">): CartSections {
  const groupIds = new Set(view.groups.map((group) => group.id));
  return {
    // A line that names a group the cart no longer has is shown on its own, so it can still be removed.
    singles: view.lines.filter((line) => line.groupId === null || !groupIds.has(line.groupId)),
    walls: view.groups.map((group) => ({
      group,
      lines: view.lines.filter((line) => line.groupId === group.id),
    })),
  };
}

/**
 * A name the customer typed (a wall's name), wrapped in a first-strong
 * isolate so it reads correctly inside a sentence in either direction: the
 * plain-text counterpart of `<bdi>`, for messages and `aria-label`s.
 */
export function isolateName(text: string): string {
  return `⁨${text}⁩`;
}

/** The product page with this configuration selected, the way the configurator writes its own URL. */
export function productHref(slug: string, config: Config): string {
  const params = new URLSearchParams({
    size: config.size,
    frame: config.frame ?? "none",
    mount: config.mount ?? "none",
  });
  return `/art/${slug}?${params.toString()}`;
}

/** Which sentence explains an unavailable line (`cart.unavailable.*`). */
export type UnavailableReason = "work" | "size" | "frame" | "mount" | "config";

export function unavailableReason(error: string | null): UnavailableReason {
  switch (error) {
    case "UNAVAILABLE":
      return "work";
    case "SIZE_NOT_AVAILABLE":
      return "size";
    case "FRAME_INACTIVE":
      return "frame";
    case "MOUNT_INACTIVE":
      return "mount";
    default:
      return "config";
  }
}

/** Which sentence explains a failed cart change (`cart.problems.*`). */
export type CartProblemKey = "network" | "cartChanged" | "notFound" | "limit" | "rateLimited" | "generic";

export function cartProblemKey(problem: { code: string; errors?: { field: string; code: string }[] }): CartProblemKey {
  switch (problem.code) {
    case "NETWORK":
      return "network";
    case "CART_CHANGED":
      return "cartChanged";
    case "NOT_FOUND":
      return "notFound";
    case "CART_LIMIT":
      return "limit";
    case "RATE_LIMITED":
      return "rateLimited";
    case "VALIDATION_FAILED":
      return problem.errors?.some((error) => error.field === "quantity") ? "limit" : "generic";
    default:
      return "generic";
  }
}

/** After these the cart on screen may be stale and is read again. */
export function staleAfter(code: string): boolean {
  return code === "CART_CHANGED" || code === "NOT_FOUND";
}

export interface WallPictureItem {
  id: string;
  image: ArtworkImage;
  resolved: ResolvedConfiguration;
  frameHex: string | null;
  mountHex: string | null;
  xMm: number;
  yMm: number;
}

/** A wall's pieces that can be drawn, each at its saved position. A piece the catalog lost is left off the picture. */
export function wallPictureItems(section: WallSection): WallPictureItem[] {
  const byId = new Map(section.lines.map((line) => [line.id, line]));
  return section.group.placements.flatMap((placement) => {
    const line = byId.get(placement.lineId);
    if (!line || !line.resolved || !line.image) {
      return [];
    }
    return [
      {
        id: line.id,
        image: line.image,
        resolved: line.resolved,
        frameHex: line.frameSwatchHex,
        mountHex: line.mountHex,
        xMm: placement.xMm,
        yMm: placement.yMm,
      },
    ];
  });
}
