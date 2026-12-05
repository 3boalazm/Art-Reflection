import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("common");

  return <main style={{ padding: "2rem" }}>{t("notFound")}</main>;
}
