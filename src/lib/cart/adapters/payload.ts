import config from "@payload-config";
import { getPayload } from "payload";

import type { Cart as CartRow } from "@/payload-types";

import type { CartRepository } from "../port";
import type { Cart, CartGroup, CartLine } from "../types";

/**
 * Carts in the `carts` collection (06 §6). The collection is closed to
 * everyone but this file: every call passes `overrideAccess`.
 *
 * `save` is a compare-and-set in ONE statement. `payload.update({ where })`
 * would not do: it selects the matching rows and then updates each by id,
 * so two requests can both pass the check and both write (Payload's own
 * jobs queue documents this and claims jobs through the adapter for the
 * same reason). `payload.db.updateOne` with `options.atomic` runs a single
 * `UPDATE ... WHERE id = $1 AND status = 'active' AND version = $2
 * RETURNING *`, so the database decides the winner.
 */

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const expiry = (): string => new Date(Date.now() + THIRTY_DAYS_MS).toISOString();

const arrayOf = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

/** The largest id a `serial` column can hold: anything above it is not a row, and Postgres would refuse the query. */
const MAX_SERIAL = 2_147_483_647;

/** `Cart.id` is the row id as a string. Anything else (a memory-backend id, say) names no row here. */
export function cartRowId(id: string): number | null {
  if (!/^[0-9]{1,10}$/.test(id)) {
    return null;
  }
  const value = Number(id);
  return value > 0 && value <= MAX_SERIAL ? value : null;
}

export function toCart(row: CartRow): Cart {
  return {
    id: String(row.id),
    status: row.status === "converted" ? "converted" : "active",
    version: row.version,
    // Written only by this adapter, from values the cart core has already validated.
    lines: arrayOf<CartLine>(row.lines),
    groups: arrayOf<CartGroup>(row.groups),
    orderNumber: row.orderNumber ?? null,
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

export const payloadCartRepository: CartRepository = {
  async findByTokenHash(tokenHash) {
    const payload = await getPayload({ config });
    const found = await payload.find({
      collection: "carts",
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: { tokenHash: { equals: tokenHash } },
    });
    const row = found.docs.at(0);
    return row ? toCart(row) : null;
  },

  async create(tokenHash) {
    const payload = await getPayload({ config });
    const row = await payload.create({
      collection: "carts",
      data: {
        tokenHash,
        status: "active",
        version: 1,
        lines: [],
        groups: [],
        expiresAt: expiry(),
      },
      depth: 0,
      overrideAccess: true,
    });
    return toCart(row);
  },

  async save(cart, expectedVersion) {
    const id = cartRowId(cart.id);
    if (id === null) {
      return null;
    }
    const payload = await getPayload({ config });
    // Typed `Document` (any) by Payload; the adapter returns the updated row, or null when no row matched.
    const row: CartRow | null = await payload.db.updateOne({
      collection: "carts",
      data: {
        lines: cart.lines,
        groups: cart.groups,
        version: expectedVersion + 1,
        expiresAt: expiry(),
        // Set here, not left to the adapter: the cart's `updatedAt` is part of what callers read back.
        updatedAt: new Date().toISOString(),
      },
      options: { atomic: true },
      where: {
        and: [{ id: { equals: id } }, { status: { equals: "active" } }, { version: { equals: expectedVersion } }],
      },
    });
    return row ? toCart(row) : null;
  },
};
