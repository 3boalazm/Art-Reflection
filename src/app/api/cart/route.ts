import { json, route } from "@/lib/api/service";
import { getCartView } from "@/lib/cart/service";

export const GET = route({}, async () => json(await getCartView()));
