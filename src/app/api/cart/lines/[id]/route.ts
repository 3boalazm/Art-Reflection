import { json, route } from "@/lib/api/service";
import { SetQuantitySchema } from "@/lib/cart/schema";
import { cartCore, readCartToken } from "@/lib/cart/service";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit/presets";

type Params = { id: string };

export const PATCH = route<typeof SetQuantitySchema, Params>(
  { body: SetQuantitySchema, rateLimit: RATE_LIMIT_PRESETS.cartChangesPerIp },
  async ({ body, params }) => {
    const outcome = await (await cartCore()).setQuantity(await readCartToken(), params.id, body.quantity);
    return json(outcome.view);
  },
);

export const DELETE = route<undefined, Params>(
  { rateLimit: RATE_LIMIT_PRESETS.cartChangesPerIp },
  async ({ params }) => {
    const outcome = await (await cartCore()).removeLine(await readCartToken(), params.id);
    return json(outcome.view);
  },
);
