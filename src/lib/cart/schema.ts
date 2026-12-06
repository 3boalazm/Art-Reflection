import { z } from "zod";

import { WallDesignSchema } from "@/lib/walls/types";

import { CART_LIMITS } from "./types";

/**
 * What the cart endpoints accept (08 §5). Strict: a price, a total or any
 * other unknown field is a validation error, never ignored (D16).
 */

const code = z.string().min(1).max(32);

export const ConfigSchema = z.strictObject({
  size: code,
  frame: code.nullable(),
  mount: code.nullable(),
});

export const AddLineSchema = z.strictObject({
  artworkSlug: z.string().regex(/^[a-z0-9-]{1,80}$/, "INVALID_FORMAT"),
  config: ConfigSchema,
  quantity: z.number().int().min(1, "OUT_OF_RANGE").max(CART_LIMITS.maxQuantity, "OUT_OF_RANGE"),
});

export const SetQuantitySchema = z.strictObject({
  quantity: z.number().int().min(1, "OUT_OF_RANGE").max(CART_LIMITS.maxQuantity, "OUT_OF_RANGE"),
});

export const AddWallSchema = z.strictObject({
  name: z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1, "REQUIRED").max(60, "TOO_LONG")),
  design: WallDesignSchema,
});

export type AddLineInput = z.infer<typeof AddLineSchema>;
export type AddWallInput = z.infer<typeof AddWallSchema>;
