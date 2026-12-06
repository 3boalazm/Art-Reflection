import { json, route } from "@/lib/api/service";
import { AddWallSchema } from "@/lib/cart/schema";
import { cartCore, persistCartToken, readCartToken } from "@/lib/cart/service";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit/presets";

/** Adds a composed wall as one group (04 §10). Sizes and prices are recomputed on the server. */
export const POST = route({ body: AddWallSchema, rateLimit: RATE_LIMIT_PRESETS.cartChangesPerIp }, async ({ body }) => {
  const outcome = await (await cartCore()).addWall(await readCartToken(), body);
  return json(await persistCartToken(outcome), { status: 201 });
});
