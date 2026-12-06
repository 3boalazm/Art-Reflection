import { json, route } from "@/lib/api/service";
import { cartCore, readCartToken } from "@/lib/cart/service";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit/presets";

type Params = { id: string };

export const DELETE = route<undefined, Params>(
  { rateLimit: RATE_LIMIT_PRESETS.cartChangesPerIp },
  async ({ params }) => {
    const outcome = await (await cartCore()).removeGroup(await readCartToken(), params.id);
    return json(outcome.view);
  },
);
