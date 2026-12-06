import type { GlobalConfig } from "payload";

import { enumText, globalHooks, staffOnly } from "@/collections/shared";

/**
 * The store's mode. While it is `preview`, the storefront says on every
 * page that shows a price that the figures are placeholders, and checkout
 * records an order request without taking payment.
 */
export const StoreSettings: GlobalConfig = {
  slug: "store-settings",
  access: {
    read: staffOnly,
    update: staffOnly,
  },
  admin: {
    description:
      "preview: prices and delivery are placeholders, and orders are recorded as requests with no payment taken. " +
      "live: reserved for the real launch.",
  },
  fields: [enumText("mode", ["preview", "live"], { defaultValue: "preview" })],
  hooks: globalHooks("store-settings", ["catalog"]),
};
