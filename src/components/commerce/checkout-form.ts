import type { ApiProblem } from "@/lib/api/client";
import type { CartView } from "@/lib/cart/view";
import { CheckoutInputSchema, toFieldErrors } from "@/lib/checkout/schema";
import { compareText } from "@/lib/format";
import { GOVERNORATES, type Governorate } from "@/lib/geo/governorates";
import type { AppLocale } from "@/lib/types";

/**
 * The checkout form's logic without the form: what it sends, how a schema
 * or server error lands on a field, which idempotency key a submit carries
 * and what each server answer means. Pure, so all of it is unit-tested.
 */

/** Field names are the schema's paths, so server and browser errors use one vocabulary. */
export const CHECKOUT_FIELDS = [
  "contact.name",
  "contact.phone",
  "contact.email",
  "address.governorate",
  "address.city",
  "address.street",
  "address.building",
  "address.floor",
  "address.apartment",
  "address.landmark",
  "note",
] as const;

export type CheckoutField = (typeof CHECKOUT_FIELDS)[number];
export type CheckoutValues = Record<CheckoutField, string>;

export const EMPTY_CHECKOUT_VALUES: CheckoutValues = {
  "contact.name": "",
  "contact.phone": "",
  "contact.email": "",
  "address.governorate": "",
  "address.city": "",
  "address.street": "",
  "address.building": "",
  "address.floor": "",
  "address.apartment": "",
  "address.landmark": "",
  note: "",
};

/** Neutral patterns shown in hints and messages: a format, not anyone's number or address. */
export const PHONE_EXAMPLE = "01X XXXX XXXX";
export const EMAIL_EXAMPLE = "name@example.com";

export function isCheckoutField(field: string): field is CheckoutField {
  return (CHECKOUT_FIELDS as readonly string[]).includes(field);
}

/** The control's DOM id; the error summary links to it. */
export function fieldDomId(field: CheckoutField): string {
  return `checkout-${field.replace(".", "-")}`;
}

export interface RequestMeta {
  locale: AppLocale;
  /** The total on screen when the customer pressed send. The only amount the browser ever sends (D16). */
  expectedTotalMinor: number;
  idempotencyKey: string;
}

const optional = (value: string): string | undefined => (value.trim().length > 0 ? value : undefined);

/** The body of `POST /api/checkout/orders`: the raw text as typed; the server normalises it with the same schema. */
export function buildCheckoutBody(values: CheckoutValues, meta: RequestMeta) {
  return {
    idempotencyKey: meta.idempotencyKey,
    expectedTotalMinor: meta.expectedTotalMinor,
    locale: meta.locale,
    contact: {
      name: values["contact.name"],
      phone: values["contact.phone"],
      email: optional(values["contact.email"]),
    },
    address: {
      governorate: values["address.governorate"],
      city: values["address.city"],
      street: values["address.street"],
      building: values["address.building"],
      floor: optional(values["address.floor"]),
      apartment: optional(values["address.apartment"]),
      landmark: optional(values["address.landmark"]),
    },
    note: optional(values.note),
  };
}

export type CheckoutBody = ReturnType<typeof buildCheckoutBody>;

/** One error code per field, as the schema names them (`REQUIRED`, `INVALID_PHONE`...). */
export type FieldErrorCodes = Partial<Record<CheckoutField, string>>;

export interface MappedErrors {
  errors: FieldErrorCodes;
  /** True when an error names something that is not a form field (the key, the total): the form can't fix it. */
  other: boolean;
}

export function mapFieldErrors(list: readonly { field: string; code: string }[]): MappedErrors {
  const errors: FieldErrorCodes = {};
  let other = false;
  for (const item of list) {
    if (isCheckoutField(item.field)) {
      errors[item.field] ??= item.code;
    } else {
      other = true;
    }
  }
  return { errors, other };
}

export type Validation = { ok: true; body: CheckoutBody } | ({ ok: false } & MappedErrors);

export function validateCheckout(values: CheckoutValues, meta: RequestMeta): Validation {
  const body = buildCheckoutBody(values, meta);
  const parsed = CheckoutInputSchema.safeParse(body);
  return parsed.success ? { ok: true, body } : { ok: false, ...mapFieldErrors(toFieldErrors(parsed.error)) };
}

// Any well-formed envelope: only the field under test decides the answer.
const PROBE_META: RequestMeta = {
  locale: "en",
  expectedTotalMinor: 0,
  idempotencyKey: "00000000-0000-4000-8000-000000000000",
};

/** The error code for one field as it stands, or null. For validating on blur. */
export function validateField(values: CheckoutValues, field: CheckoutField): string | null {
  const result = validateCheckout(values, PROBE_META);
  return result.ok ? null : (result.errors[field] ?? null);
}

/** Message keys under `checkout.errors`. */
export type ErrorMessageKey =
  | "nameRequired"
  | "phoneRequired"
  | "phoneInvalid"
  | "emailInvalid"
  | "governorateRequired"
  | "governorateInvalid"
  | "cityRequired"
  | "streetRequired"
  | "buildingRequired"
  | "tooLong"
  | "invalid";

const REQUIRED_KEY: Partial<Record<CheckoutField, ErrorMessageKey>> = {
  "contact.name": "nameRequired",
  "contact.phone": "phoneRequired",
  "address.governorate": "governorateRequired",
  "address.city": "cityRequired",
  "address.street": "streetRequired",
  "address.building": "buildingRequired",
};

/** The sentence that tells the customer what to do about `code` on `field`. */
export function errorMessageKey(field: CheckoutField, code: string): ErrorMessageKey {
  switch (code) {
    case "REQUIRED":
      return REQUIRED_KEY[field] ?? "invalid";
    case "INVALID_PHONE":
      return "phoneInvalid";
    case "INVALID_EMAIL":
      return "emailInvalid";
    case "INVALID_GOVERNORATE":
      return "governorateInvalid";
    case "TOO_LONG":
      return "tooLong";
    default:
      return "invalid";
  }
}

/** The fields that currently have an error, in form order (for the error summary). */
export function fieldsWithErrors(errors: FieldErrorCodes): CheckoutField[] {
  return CHECKOUT_FIELDS.filter((field) => errors[field] !== undefined);
}

// ---- Idempotency ----

/** Everything a request says, except its key. Two submits with the same signature are the same request. */
export function requestSignature(values: CheckoutValues, meta: Omit<RequestMeta, "idempotencyKey">): string {
  return JSON.stringify(buildCheckoutBody(values, { ...meta, idempotencyKey: "" }));
}

/** A version-4 UUID. `crypto.randomUUID` needs a secure context; `getRandomValues` covers a phone on a LAN address. */
export function newUuid(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Hands out the idempotency key for a submit. The same request (a double
 * click, a retry after a lost connection) gets the same key, so the server
 * answers with the one order it already made; a request that says anything
 * different (an edited field, an accepted new total) gets a new key.
 */
export function createKeyKeeper(newKey: () => string = newUuid) {
  let held: { signature: string; key: string } | null = null;
  return {
    keyFor(signature: string): string {
      if (held?.signature !== signature) {
        held = { signature, key: newKey() };
      }
      return held.key;
    },
    /** Forget the key: the next submit starts a new attempt even if nothing changed. */
    reset(): void {
      held = null;
    },
  };
}

export type KeyKeeper = ReturnType<typeof createKeyKeeper>;

// ---- What the server answered ----

export type SubmitProblem =
  | { kind: "validation"; errors: FieldErrorCodes }
  | { kind: "priceChanged"; fromMinor: number; toMinor: number | null; cart: CartView | null }
  | { kind: "unavailable"; cart: CartView | null }
  | { kind: "cartEmpty" }
  | { kind: "alreadyOrdered"; orderNumber: number | null }
  | { kind: "keyReused" }
  | { kind: "cartChanged" }
  | { kind: "rateLimited" }
  | { kind: "network" }
  | { kind: "failed" };

/** The cart a 409 carries, if it has the shape the summary reads. */
function carriedCart(value: unknown): CartView | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const candidate = value as Partial<CartView>;
  return Array.isArray(candidate.lines) &&
    Array.isArray(candidate.groups) &&
    typeof candidate.totals?.totalMinor === "number" &&
    typeof candidate.version === "number"
    ? (candidate as CartView)
    : null;
}

const orderNumberOf = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;

export function submitProblem(problem: ApiProblem, shownTotalMinor: number): SubmitProblem {
  switch (problem.code) {
    case "VALIDATION_FAILED": {
      const mapped = mapFieldErrors(problem.errors ?? []);
      return fieldsWithErrors(mapped.errors).length > 0
        ? { kind: "validation", errors: mapped.errors }
        : { kind: "failed" };
    }
    case "PRICE_CHANGED": {
      const cart = carriedCart(problem.cart);
      return { kind: "priceChanged", fromMinor: shownTotalMinor, toMinor: cart?.totals.totalMinor ?? null, cart };
    }
    case "PIECE_UNAVAILABLE":
      return { kind: "unavailable", cart: carriedCart(problem.cart) };
    case "CART_EMPTY":
      return { kind: "cartEmpty" };
    case "CART_ALREADY_ORDERED":
      return { kind: "alreadyOrdered", orderNumber: orderNumberOf(problem.orderNumber) };
    case "IDEMPOTENCY_KEY_REUSED":
      return { kind: "keyReused" };
    case "CART_CHANGED":
      return { kind: "cartChanged" };
    case "RATE_LIMITED":
      return { kind: "rateLimited" };
    case "NETWORK":
      return { kind: "network" };
    default:
      return { kind: "failed" };
  }
}

/** The governorates by name, in the reader's language and its alphabetical order. */
export function sortedGovernorates(locale: AppLocale): Governorate[] {
  return [...GOVERNORATES].sort((a, b) => compareText(a.name[locale], b.name[locale], locale));
}
