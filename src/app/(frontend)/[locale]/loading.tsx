import { getTranslations } from "next-intl/server";

export default async function Loading() {
  const t = await getTranslations("common");

  return <main style={{ padding: "2rem" }}>{t("loading")}</main>;
}
