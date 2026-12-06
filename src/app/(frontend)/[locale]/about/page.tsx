import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ProsePage, ProseSection } from "@/components/content/Prose";
import { ButtonLink } from "@/components/ui/Button";
import { getStoreMode } from "@/lib/catalog/queries";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  return pageMetadata({
    locale,
    path: "/about",
    title: t("titleTemplate", { title: t("aboutTitle") }),
    description: t("aboutDescription"),
  });
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const mode = await getStoreMode();

  return (
    <ProsePage title={t("title")} lede={t("lede")}>
      <ProseSection title={t("wallTitle")}>
        <p>{t("wallBody")}</p>
      </ProseSection>
      <ProseSection title={t("madeTitle")}>
        <p>{t("madeBody")}</p>
      </ProseSection>
      <ProseSection title={t("togetherTitle")}>
        <p>{t("togetherBody")}</p>
      </ProseSection>
      {mode === "preview" ? (
        <ProseSection title={t("previewTitle")}>
          <p>{t("previewBody")}</p>
        </ProseSection>
      ) : null}
      <div className="motion-reveal pt-10">
        <ButtonLink href="/shop">{t("cta")}</ButtonLink>
      </div>
    </ProsePage>
  );
}
