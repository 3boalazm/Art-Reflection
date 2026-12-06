import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { CheckoutForm } from "@/components/commerce/CheckoutForm";
import { getCartView } from "@/lib/cart/service";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  return pageMetadata({
    locale,
    path: "/checkout",
    title: t("metadata.titleTemplate", { title: t("metadata.checkoutTitle") }),
    description: t("checkout.metaDescription"),
    index: false,
  });
}

/**
 * Checkout sends an order request for the cart as the server prices it now.
 * An empty cart is not redirected anywhere: the form shows the empty state
 * and where to go, so the back button never loops.
 */
export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const view = await getCartView();

  return (
    <section className="shell py-12 md:py-16">
      <h1 className="display-lg">{t("checkout.title")}</h1>
      <CheckoutForm initial={view} />
    </section>
  );
}
