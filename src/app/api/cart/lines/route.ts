import { json, route } from "@/lib/api/service";
import { AddLineSchema } from "@/lib/cart/schema";
import { cartCore, persistCartToken, readCartToken } from "@/lib/cart/service";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit/presets";

export const POST = route({ body: AddLineSchema, rateLimit: RATE_LIMIT_PRESETS.cartChangesPerIp }, async ({ body }) => {
  const outcome = await (await cartCore()).addLine(await readCartToken(), body);
  return json(await persistCartToken(outcome), { status: 201 });
});
