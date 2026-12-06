import { json, route } from "@/lib/api/service";
import { CheckoutInputSchema } from "@/lib/checkout/schema";
import { placeOrder } from "@/lib/orders/service";
import { RATE_LIMIT_PRESETS } from "@/lib/rate-limit/presets";

/**
 * Places an order request (08 §5). The body carries what the customer chose
 * and the total they saw; the order is priced again on the server and a
 * different total answers 409 PRICE_CHANGED. Nothing is charged here.
 */
export const POST = route(
  { body: CheckoutInputSchema, rateLimit: RATE_LIMIT_PRESETS.placeOrderPerIp },
  async ({ body }) => {
    const order = await placeOrder(body);
    return json({ orderNumber: order.number }, { status: 201 });
  },
);
