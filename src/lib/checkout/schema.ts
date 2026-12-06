import { z } from "zod";

import { findGovernorate } from "@/lib/geo/governorates";

import { normalizeEgyptMobile, toWesternDigits } from "./phone";

/**
 * What the checkout form may send (08 §5 "Place an order"). `.strict()`
 * everywhere: an unknown field - a price, a discount, a total other than
 * the one the customer saw - is a validation error, never ignored (D16).
 * Error messages are stable codes; the form maps them to its own copy.
 */

const text = (min: number, max: number, code = "REQUIRED") =>
  z
    .string()
    .transform((value) => toWesternDigits(value).replace(/\s+/g, " ").trim())
    .pipe(z.string().min(min, code).max(max, "TOO_LONG"));

const optionalText = (max: number) =>
  z
    .string()
    .optional()
    .transform((value) => {
      const cleaned = toWesternDigits(value ?? "").replace(/\s+/g, " ").trim();
      return cleaned.length > 0 ? cleaned : null;
    })
    .pipe(z.string().max(max, "TOO_LONG").nullable());

export const CheckoutInputSchema = z
  .object({
    idempotencyKey: z.uuid("INVALID_FORMAT"),
    /** The total the customer was shown; a different server total answers 409 PRICE_CHANGED. */
    expectedTotalMinor: z.number().int().min(0),
    locale: z.enum(["en", "ar"]),
    contact: z
      .object({
        name: text(2, 80),
        phone: z
          .string()
          .min(1, "REQUIRED")
          .max(32, "TOO_LONG")
          .transform((value, ctx) => {
            const normalized = normalizeEgyptMobile(value);
            if (!normalized) {
              ctx.addIssue({ code: "custom", message: "INVALID_PHONE" });
              return z.NEVER;
            }
            return normalized;
          }),
        email: z
          .string()
          .max(254, "TOO_LONG")
          .optional()
          .transform((value) => {
            const cleaned = (value ?? "").trim().toLowerCase();
            return cleaned.length > 0 ? cleaned : null;
          })
          .pipe(z.email("INVALID_EMAIL").nullable()),
      })
      .strict(),
    address: z
      .object({
        governorate: z
          .string()
          .min(1, "REQUIRED")
          .refine((code) => findGovernorate(code) !== undefined, "INVALID_GOVERNORATE"),
        city: text(2, 60),
        street: text(3, 120),
        building: text(1, 20),
        floor: optionalText(10),
        apartment: optionalText(10),
        landmark: optionalText(120),
      })
      .strict(),
    note: optionalText(500),
  })
  .strict();

export type CheckoutInput = z.infer<typeof CheckoutInputSchema>;

/** `contact.phone` → `{ field: "contact.phone", code: "INVALID_PHONE" }`, one entry per field. */
export function toFieldErrors(error: z.ZodError): { field: string; code: string }[] {
  const seen = new Map<string, string>();
  for (const issue of error.issues) {
    const field = issue.path.join(".") || "_";
    if (!seen.has(field)) {
      const known = /^[A-Z_]+$/.test(issue.message) ? issue.message : issue.code === "unrecognized_keys" ? "UNKNOWN_FIELD" : "INVALID_FORMAT";
      seen.set(field, known);
    }
  }
  return Array.from(seen, ([field, code]) => ({ field, code }));
}
