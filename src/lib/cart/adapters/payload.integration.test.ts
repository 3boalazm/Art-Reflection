import { randomUUID } from "node:crypto";

import config from "@payload-config";
import { sql } from "@payloadcms/db-postgres";
import { getPayload } from "payload";
import type { Payload } from "payload";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { WallDesign } from "@/lib/walls/types";

import type { Cart, CartGroup, CartLine } from "../types";
import { payloadCartRepository as carts } from "./payload";

/**
 * The cart adapter against a real Postgres database. Run with
 * `pnpm test:integration` against a disposable database only (CI: a
 * `postgres:16` service, migrated first).
 *
 * Every cart this file creates has a token hash under one random prefix,
 * and only those rows are removed afterwards.
 */

const PREFIX = `it-cart-${randomUUID()}`;
const newTokenHash = (): string => `${PREFIX}-${randomUUID()}`;

let payload: Payload;

beforeAll(async () => {
  payload = await getPayload({ config });
});

afterAll(async () => {
  if (payload) {
    await payload.db.drizzle.execute(sql`delete from carts where token_hash like ${`${PREFIX}%`}`);
    await payload.destroy();
  }
});

const single: CartLine = {
  id: "line-single",
  artworkSlug: "nile-at-dusk",
  config: { size: "A3", frame: "OAK", mount: "WHITE" },
  quantity: 2,
  groupId: null,
};

const design: WallDesign = {
  schemaVersion: 1,
  title: "Over the sofa",
  wall: { widthMm: 3600, heightMm: 2700, colorHex: "#F4F1EA", eyeLevelMm: 1450, clearanceMm: 200 },
  layout: { template: "row-2", gapMm: 60, mode: "template" },
  items: [
    {
      id: "line-wall-1",
      artworkSlug: "salt-flat",
      config: { size: "A3", frame: "BLACK", mount: null },
      xMm: 1200,
      yMm: 900,
      slot: 0,
    },
    {
      id: "line-wall-2",
      artworkSlug: "pine-light",
      config: { size: "A3", frame: "BLACK", mount: null },
      xMm: 1700,
      yMm: 900,
      slot: 1,
    },
  ],
};

const group: CartGroup = { id: "group-1", source: "studio", name: "Over the sofa", design };

const wallLines: CartLine[] = design.items.map((item) => ({
  id: item.id,
  artworkSlug: item.artworkSlug,
  config: item.config,
  quantity: 1,
  groupId: group.id,
}));

describe("payloadCartRepository (real Postgres)", () => {
  it("creates an empty active cart and finds it by its token hash", async () => {
    const tokenHash = newTokenHash();
    const created = await carts.create(tokenHash);

    expect(created).toMatchObject({ status: "active", version: 1, lines: [], groups: [], orderNumber: null });
    // The row id as a string; it never leaves the server.
    expect(created.id).toMatch(/^[0-9]+$/);
    expect(Number.isNaN(Date.parse(created.updatedAt))).toBe(false);

    expect(await carts.findByTokenHash(tokenHash)).toEqual(created);
    expect(await carts.findByTokenHash(newTokenHash())).toBeNull();
  });

  it("gives a new cart thirty days", async () => {
    const created = await carts.create(newTokenHash());
    const row = await payload.findByID({ id: Number(created.id), collection: "carts", depth: 0, overrideAccess: true });

    const daysLeft = (Date.parse(String(row.expiresAt)) - Date.now()) / (24 * 60 * 60 * 1000);
    expect(daysLeft).toBeGreaterThan(29);
    expect(daysLeft).toBeLessThanOrEqual(30);
  });

  it("saves lines and groups and bumps the version", async () => {
    const tokenHash = newTokenHash();
    const created = await carts.create(tokenHash);

    const saved = await carts.save({ ...created, lines: [single, ...wallLines], groups: [group] }, created.version);

    expect(saved).not.toBeNull();
    expect(saved).toMatchObject({ id: created.id, status: "active", version: 2, orderNumber: null });
    // Stored as JSON and read back unchanged, nulls and nested design included.
    expect(saved?.lines).toEqual([single, ...wallLines]);
    expect(saved?.groups).toEqual([group]);
    expect(Date.parse(saved?.updatedAt ?? "")).toBeGreaterThanOrEqual(Date.parse(created.updatedAt));

    expect(await carts.findByTokenHash(tokenHash)).toEqual(saved);

    // And again from the new version: back to empty.
    const emptied = await carts.save({ ...(saved as Cart), lines: [], groups: [] }, 2);
    expect(emptied).toMatchObject({ version: 3, lines: [], groups: [] });
  });

  it("returns null and writes nothing when the version has moved", async () => {
    const tokenHash = newTokenHash();
    const created = await carts.create(tokenHash);
    const current = await carts.save({ ...created, lines: [single] }, 1);
    expect(current?.version).toBe(2);

    // A second tab still holding version 1.
    const stale = await carts.save({ ...created, lines: [] }, 1);
    expect(stale).toBeNull();
    // Nor may a caller skip ahead.
    expect(await carts.save({ ...created, lines: [] }, 3)).toBeNull();

    expect(await carts.findByTokenHash(tokenHash)).toEqual(current);
  });

  it("lets exactly one of several simultaneous saves win", async () => {
    const tokenHash = newTokenHash();
    const created = await carts.create(tokenHash);

    const attempts = await Promise.all(
      [1, 2, 3, 4, 5].map((quantity) => carts.save({ ...created, lines: [{ ...single, quantity }] }, 1)),
    );

    const winners = attempts.filter((result): result is Cart => result !== null);
    expect(winners).toHaveLength(1);
    expect(winners.at(0)?.version).toBe(2);
    // What is stored is the winner's write, whole.
    expect(await carts.findByTokenHash(tokenHash)).toEqual(winners.at(0));
  });

  it("refuses to save a converted cart", async () => {
    const tokenHash = newTokenHash();
    const created = await carts.create(tokenHash);
    // What the order adapter does when the cart becomes an order.
    await payload.db.drizzle.execute(
      sql`update carts set status = 'converted', order_number = 100001, version = 2 where id = ${Number(created.id)}`,
    );

    expect(await carts.save({ ...created, lines: [single] }, 1)).toBeNull();
    expect(await carts.save({ ...created, lines: [single] }, 2)).toBeNull();

    expect(await carts.findByTokenHash(tokenHash)).toMatchObject({
      status: "converted",
      version: 2,
      orderNumber: 100001,
      lines: [],
    });
  });

  it("returns null for a cart id that names no row", async () => {
    const created = await carts.create(newTokenHash());

    expect(await carts.save({ ...created, id: "2147483000" }, 1)).toBeNull();
    // An id from the in-memory backend is not a row id at all.
    expect(await carts.save({ ...created, id: "mem_1" }, 1)).toBeNull();
  });

  it("refuses a status or a version the CHECK constraints do not allow", async () => {
    const created = await carts.create(newTokenHash());
    const id = Number(created.id);

    await expect(
      payload.db.drizzle.execute(sql`update carts set status = 'abandoned' where id = ${id}`),
    ).rejects.toThrow();
    await expect(payload.db.drizzle.execute(sql`update carts set version = 0 where id = ${id}`)).rejects.toThrow();

    expect((await payload.findByID({ id, collection: "carts", depth: 0, overrideAccess: true })).status).toBe("active");
  });
});
