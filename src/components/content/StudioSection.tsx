import { getLocale, getTranslations } from "next-intl/server";

export async function StudioSection() {
  const locale = await getLocale();
  const t = await getTranslations("studio");
  const isArabic = locale === "ar";

  const steps = [
    { num: "01", title: t("step1Title"), body: t("step1Body") },
    { num: "02", title: t("step2Title"), body: t("step2Body") },
    { num: "03", title: t("step3Title"), body: t("step3Body") },
  ];

  const numberClass = isArabic
    ? "font-arabic font-bold not-italic"
    : "font-display italic font-semibold";

  return (
    <section id="studio" className="scroll-mt-16 py-24 md:scroll-mt-16">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="mb-12 max-w-[60ch]">
          <p className="mb-3 text-[0.8rem] font-bold tracking-wide text-accent uppercase">
            {t("kicker")}
          </p>
          <h2
            className={`m-0 mb-4 text-[clamp(2rem,4vw,3.2rem)] leading-[1.08] tracking-tight ${
              isArabic ? "font-arabic font-bold leading-[1.3] tracking-normal" : "font-display font-semibold"
            }`}
          >
            {t("title")}
          </h2>
          <p className="text-[1.08rem] text-ink-2">{t("lede")}</p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((step) => (
            <article key={step.num} className="rounded-lg border border-line bg-surface p-8">
              <div className={`mb-4 text-[1.6rem] text-accent ${numberClass}`}>{step.num}</div>
              <h3 className="m-0 mb-2 text-[1.15rem] font-bold">{step.title}</h3>
              <p className="m-0 text-[0.96rem] text-ink-2">{step.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
