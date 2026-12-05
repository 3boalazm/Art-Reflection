import { getPayload } from "payload";

import config from "@payload-config";
import { serverEnv } from "@/lib/env";

/**
 * Idempotent dev seed (F-04, 06 §16). Running this twice must leave the
 * database unchanged: the only thing it writes is upserted by email, never
 * blindly inserted.
 *
 * Deliberately NOT seeded yet — none of these collections exist:
 * - 06 §16 taxonomy (moods, rooms, styles, color families) — CAT-01.
 * - Sample catalog (artworks, frame profiles, sizes) — CAT-01/CAT-02.
 * - Price matrix and wall-bundle discount rules — PRC-02/PRC-07.
 * - Shipping zones — PRC-07.
 * Each lands with its own story; faking them now would be the placeholder
 * business collections CLAUDE.md warns against building ahead of need.
 */

const OWNER_EMAIL = "owner@art-reflection.local";

async function main() {
  const password = serverEnv.SEED_OWNER_PASSWORD;
  if (!password) {
    throw new Error(
      "db:seed: SEED_OWNER_PASSWORD is not set. Set it (e.g. in .env.local) to seed the " +
        "local-dev owner account — the password is never hardcoded.",
    );
  }

  const payload = await getPayload({ config });

  const existing = await payload.find({
    collection: "staff",
    limit: 1,
    where: { email: { equals: OWNER_EMAIL } },
  });

  const owner = existing.docs.at(0);
  if (owner) {
    await payload.update({
      id: owner.id,
      collection: "staff",
      data: { password },
    });
    console.log(`db:seed: local-dev owner account already exists (${OWNER_EMAIL}) — password refreshed, nothing duplicated.`);
  } else {
    await payload.create({
      collection: "staff",
      data: { email: OWNER_EMAIL, password },
    });
    console.log(`db:seed: created local-dev owner account (${OWNER_EMAIL}).`);
  }

  console.log(
    "db:seed: deferred — not seeded yet: 06 §16 taxonomy (moods/rooms/styles/color " +
      "families), the sample catalog, the price matrix and wall-bundle rules, and " +
      "shipping zones. They land with CAT-01, PRC-02 and PRC-07, once those " +
      "collections exist.",
  );

  await payload.destroy();
}

main();
