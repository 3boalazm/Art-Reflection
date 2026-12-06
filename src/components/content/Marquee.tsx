import { getLocale, getTranslations } from "next-intl/server";

import { marquee } from "@/components/content/home-mock-data";
import { MarqueeMotion } from "@/components/content/MarqueeMotion";

export async function Marquee() {
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("common");
  const items = marquee[locale];

  return (
    <MarqueeMotion
      items={[...items, ...items]}
      pauseLabel={t("pauseMotion")}
      resumeLabel={t("resumeMotion")}
    />
  );
}
