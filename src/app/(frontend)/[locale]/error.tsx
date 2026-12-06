"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonLink } from "@/components/ui/Button";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("common");

  return (
    <section className="shell py-24 md:py-36">
      <h1 className="display-lg max-w-[18ch]">{t("errorTitle")}</h1>
      <p className="lede mt-5 max-w-[46ch]">{t("errorBody")}</p>
      <div className="mt-9 flex flex-wrap gap-4">
        <Button onClick={reset}>{t("errorRetry")}</Button>
        <ButtonLink href="/shop" variant="secondary">
          {t("notFoundCta")}
        </ButtonLink>
      </div>
    </section>
  );
}
