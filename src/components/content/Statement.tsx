import { getLocale, getTranslations } from "next-intl/server";

export async function Statement() {
  const locale = await getLocale();
  const t = await getTranslations();
  const isArabic = locale === "ar";

  return (
    <section className="bg-accent py-32 text-center text-on-accent">
      <p
        className={`mx-auto max-w-[20ch] text-[clamp(1.8rem,4.6vw,3.6rem)] leading-[1.18] text-balance ${
          isArabic ? "font-arabic font-bold leading-[1.5]" : "font-display font-medium italic"
        }`}
      >
        {t("statement")}
      </p>
    </section>
  );
}
