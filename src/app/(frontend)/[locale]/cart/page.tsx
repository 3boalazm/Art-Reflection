import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { connection } from "next/server";

import { CartContents } from "@/components/commerce/CartContents";
import { getCartView } from "@/lib/cart/service";
import type { CartView } from "@/lib/cart/view";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  return pageMetadata({
    locale,
    path: "/cart",
    title: t("metadata.titleTemplate", { title: t("metadata.cartTitle") }),
    description: t("cart.metaDescription"),
    index: false,
  });
}

/**
 * The visitor's cart, priced on the server for this request. A failed read
 * leaves the client to load it and say so. `connection()` sits outside the
 * `try` so the page is always rendered per request, never prerendered empty.
 */
async function readCart(): Promise<CartView | null> {
  await connection();
  try {
    return await getCartView();
  } catch {
    return null;
  }
}

export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const initial = await readCart();

  return (
    <section className="shell py-12 md:py-16">
      <h1 className="display-lg">{t("cart.title")}</h1>
      <CartContents initial={initial} />
    </section>
  );
}
