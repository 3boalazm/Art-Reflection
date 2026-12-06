import { getTranslations } from "next-intl/server";

import { ButtonLink } from "@/components/ui/Button";

export default async function NotFound() {
  const t = await getTranslations("common");

  return (
    <section className="shell py-24 md:py-36">
      <h1 className="display-lg max-w-[18ch]">{t("notFoundTitle")}</h1>
      <p className="lede mt-5 max-w-[46ch]">{t("notFoundBody")}</p>
      <ButtonLink href="/shop" className="mt-9">
        {t("notFoundCta")}
      </ButtonLink>
    </section>
  );
}
