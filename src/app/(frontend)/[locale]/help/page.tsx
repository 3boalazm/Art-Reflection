import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ProsePage, ProseSection } from "@/components/content/Prose";
import { ButtonLink } from "@/components/ui/Button";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  return pageMetadata({
    locale,
    path: "/help",
    title: t("titleTemplate", { title: t("helpTitle") }),
    description: t("helpDescription"),
  });
}

export default async function HelpPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("help");

  return (
    <ProsePage title={t("title")} lede={t("lede")}>
      <ProseSection id="preview" title={t("previewTitle")}>
        <p>{t("previewBody")}</p>
      </ProseSection>
      <ProseSection id="ordering" title={t("orderTitle")}>
        <p>{t("orderBody")}</p>
      </ProseSection>
      <ProseSection id="after" title={t("confirmTitle")}>
        <p>{t("confirmBody")}</p>
      </ProseSection>
      <ProseSection id="sizes" title={t("sizesTitle")}>
        <p>{t("sizesBody")}</p>
      </ProseSection>
      <ProseSection id="studio" title={t("studioTitle")}>
        <p>{t("studioBody")}</p>
      </ProseSection>
      <ProseSection id="find" title={t("findTitle")}>
        <p>{t("findBody")}</p>
      </ProseSection>
      <div className="motion-reveal pt-10">
        <ButtonLink href="/shop">{t("cta")}</ButtonLink>
      </div>
    </ProsePage>
  );
}
