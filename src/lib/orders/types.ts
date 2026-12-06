import type { StoreMode } from "@/lib/catalog/types";
import type { Config, ParcelClass, ResolvedConfiguration } from "@/lib/pricing/types";
import type { AppLocale, Bilingual } from "@/lib/types";
import type { WallDesign } from "@/lib/walls/types";

/** 06 §7. Order, payment and shipment each have their own status. */
export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "in_production",
  "ready_to_ship",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
  "returned",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PENDING_STEPS = [
  "awaiting_payment",
  "awaiting_transfer",
  "awaiting_verification",
  "awaiting_confirmation",
] as const;
export type PendingStep = (typeof PENDING_STEPS)[number];

export const PAYMENT_STATUSES = [
  "unpaid",
  "pending",
  "paid",
  "collected",
  "partially_refunded",
  "refunded",
  "failed",
  "expired",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/**
 * `unset` is this build's addition to 06's list: no payment provider is
 * connected (Q6), so an order request records that the method is still to
 * be agreed with the customer rather than pretending one was chosen.
 */
export const PAYMENT_METHODS = ["unset", "card", "wallet", "instapay", "cod", "instalments"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface OrderState {
  status: OrderStatus;
  /** Set exactly when `status` is `pending` (a database CHECK enforces it too). */
  pendingStep: PendingStep | null;
}

export interface OrderContact {
  name: string;
  phoneE164: string;
  email: string | null;
}

export interface OrderAddress {
  governorateCode: string;
  governorateName: Bilingual;
  zoneCode: string;
  city: string;
  street: string;
  building: string;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
}

/** A line as ordered: a full snapshot, so later catalog or price edits never rewrite history (06 §7). */
export interface OrderLine {
  lineNo: number;
  artworkSlug: string;
  artworkCode: string;
  title: Bilingual;
  sku: string;
  config: Config;
  resolved: ResolvedConfiguration;
  quantity: number;
  unitPriceMinor: number;
  wallDiscountMinor: number;
  lineTotalMinor: number;
  wallGroupId: string | null;
  parcelClass: ParcelClass;
}

export interface OrderWallGroup {
  id: string;
  name: string;
  design: WallDesign;
  discountBps: number;
  discountMinor: number;
}

export interface Order extends OrderState {
  /** Shown as #100245. Sequential, so it never unlocks an order on its own. */
  number: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  /** The store's mode when the order was placed: a `preview` order is a request, not a sale. */
  storeMode: StoreMode;
  contact: OrderContact;
  shippingAddress: OrderAddress;
  locale: AppLocale;
  subtotalMinor: number;
  wallDiscountMinor: number;
  promoDiscountMinor: number;
  shippingMinor: number;
  /** True when delivery was not priced at checkout and is agreed at confirmation. */
  shippingPending: boolean;
  codFeeMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: "EGP";
  lines: OrderLine[];
  wallGroups: OrderWallGroup[];
  customerNote: string | null;
  placedAt: string;
}

/** The order plus what only the server may see. */
export interface StoredOrder extends Order {
  accessTokenHash: string;
  idempotencyKey: string;
  idempotencyRequestHash: string;
  cartId: string;
}

export interface OrderEvent {
  type: "status" | "note";
  from: string | null;
  to: string;
  actor: { type: "system" | "staff" | "customer" };
  reason: string | null;
  createdAt: string;
}

export const stateLabel = (state: OrderState): string =>
  state.pendingStep ? `${state.status}:${state.pendingStep}` : state.status;
