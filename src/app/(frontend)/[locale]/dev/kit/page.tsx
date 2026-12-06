import { readFileSync } from "node:fs";
import path from "node:path";

import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { frameArtwork } from "@/lib/catalog/framing";
import { seedArtworks } from "@/lib/catalog/seed-catalog";
import { seedReferenceData } from "@/lib/pricing/seed-reference";
import { contrastRatio } from "@/lib/design-tokens/contrast";
import { parseColorTokens } from "@/lib/design-tokens/parse-design-md";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

/**
 * DS-01 / 05 §1 rule 11: "Every component has an entry in /{locale}/dev/kit,
 * which returns notFound() in production." Lives under the locale segment
 * (not a customer route — never linked, never in a sitemap) so it reuses
 * the locale layout's fonts, and so each panel below can mount its own
 * `NextIntlClientProvider` pinned to a specific locale regardless of which
 * `/{locale}/dev/kit` URL loaded the page, to show both directions on one
 * screen as the story asks. `notFound()` runs before any other work, so a
 * production build never reads these files or renders this content.
 */
/**
 * Token names, hex values and ratios are Latin/digit technical strings, not
 * prose — isolated in `<bdi dir="ltr">` wherever they can appear inside an
 * Arabic-direction panel, same rule as a SKU or order number (05 §3): without
 * it, the `--` prefix an RTL run reorders to the end ("color-ground--").
 */
function Raw({ children }: { children: string }) {
  return <bdi dir="ltr">{children}</bdi>;
}

export default async function DevKitPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const t = await getTranslations("devKit");
  const sample = seedArtworks[0];
  const sampleFraming = sample ? frameArtwork(sample, sample.defaultConfig, seedReferenceData) : null;
  const panels = [
    { locale: "en", dir: "ltr", messages: en, label: t("panelEn") },
    { locale: "ar", dir: "rtl", messages: ar, label: t("panelAr") },
  ] as const;

  const designMd = readFileSync(path.join(process.cwd(), "DESIGN.md"), "utf-8");
  const colorTokens = parseColorTokens(designMd);
  const hexTokens = Object.entries(colorTokens).filter(([, value]) => value.startsWith("#"));
  const hex = (role: string): string => {
    const value = colorTokens[`--color-${role}`];
    if (!value?.startsWith("#")) {
      throw new Error(`--color-${role} is not a plain hex value in DESIGN.md`);
    }
    return value;
  };

  // Mirrors src/lib/design-tokens/design-tokens.sync.test.ts's own pairs —
  // this page shows the same contract the CI test enforces, computed the
  // same way, not a second hand-maintained list.
  const AA_BODY = 4.5;
  const AA_LARGE_TEXT = 3;
  const contrastPairs = [
    { fg: "ink", bg: "ground", min: AA_BODY },
    { fg: "ink", bg: "surface", min: AA_BODY },
    { fg: "ink-2", bg: "ground", min: AA_BODY },
    { fg: "ink-2", bg: "surface", min: AA_BODY },
    { fg: "ink-3", bg: "ground", min: AA_LARGE_TEXT },
    { fg: "on-accent", bg: "accent", min: AA_BODY },
    { fg: "on-dark", bg: "dark", min: AA_BODY },
    { fg: "on-dark", bg: "dark-surface", min: AA_BODY },
    { fg: "on-dark-muted", bg: "dark", min: AA_BODY },
    { fg: "on-dark-muted", bg: "dark-surface", min: AA_BODY },
  ].map((pair) => ({
    ...pair,
    ratio: contrastRatio(hex(pair.fg), hex(pair.bg)),
  }));

  const spaceScale = [4, 8, 12, 16, 24, 32, 40, 48, 64, 96, 128];
  const radiusScale: Array<["sm" | "md" | "lg", string]> = [
    ["sm", "rounded-sm"],
    ["md", "rounded-md"],
    ["lg", "rounded-lg"],
  ];
  const shadowScale: Array<["card" | "tile" | "frame", string]> = [
    ["card", "shadow-card"],
    ["tile", "shadow-tile"],
    ["frame", "shadow-frame"],
  ];

  return (
    <div className="mx-auto max-w-[1240px] px-6 py-16 text-ink">
      <h1 className="m-0 mb-2 text-[2rem] font-semibold">{t("title")}</h1>
      <p className="m-0 mb-12 max-w-[68ch] text-ink-2">{t("subtitle")}</p>

      <section className="mb-16">
        <h2 className="m-0 mb-1 text-lg font-semibold">{t("colorsHeading")}</h2>
        <p className="m-0 mb-6 text-sm text-ink-2">{t("colorsCaption")}</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
          {hexTokens.map(([name, value]) => (
            <div key={name} className="overflow-hidden rounded-md border border-line">
              <div className="h-16" style={{ backgroundColor: value }} />
              <div className="p-2">
                <p className="m-0 truncate text-[0.75rem] font-semibold">
                  <Raw>{name}</Raw>
                </p>
                <p className="m-0 text-[0.7rem] text-ink-2 tabular-nums">
                  <Raw>{value.toUpperCase()}</Raw>
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-16">
        <h2 className="m-0 mb-1 text-lg font-semibold">{t("contrastHeading")}</h2>
        <p className="m-0 mb-6 max-w-[68ch] text-sm text-ink-2">{t("contrastCaption")}</p>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line-strong text-start">
              <th className="p-2 text-start">{t("contrastTableFg")}</th>
              <th className="p-2 text-start">{t("contrastTableBg")}</th>
              <th className="p-2 text-start tabular-nums">{t("contrastTableRatio")}</th>
              <th className="p-2 text-start tabular-nums">{t("contrastTableMin")}</th>
              <th className="p-2 text-start">—</th>
            </tr>
          </thead>
          <tbody>
            {contrastPairs.map((pair) => {
              const passes = pair.ratio >= pair.min;
              return (
                <tr key={`${pair.fg}-${pair.bg}`} className="border-b border-line">
                  <td className="p-2">
                    <Raw>{`--color-${pair.fg}`}</Raw>
                  </td>
                  <td className="p-2">
                    <Raw>{`--color-${pair.bg}`}</Raw>
                  </td>
                  <td className="p-2 tabular-nums">
                    <Raw>{`${pair.ratio.toFixed(1)}:1`}</Raw>
                  </td>
                  <td className="p-2 tabular-nums">
                    <Raw>{`${pair.min}:1`}</Raw>
                  </td>
                  <td className={`p-2 font-semibold ${passes ? "text-ink" : "text-accent"}`}>
                    {passes ? t("contrastPass") : t("contrastFail")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="mb-16">
        <h2 className="m-0 mb-1 text-lg font-semibold">{t("typeHeading")}</h2>
        <p className="m-0 mb-6 max-w-[68ch] text-sm text-ink-2">{t("typeCaption")}</p>
        <div className="flex flex-col gap-6">
          <div>
            <p className="m-0 mb-1 text-xs text-ink-2">{t("typeFamilyDisplay")}</p>
            <p className="m-0 font-display text-3xl italic">{t("sampleText")}</p>
          </div>
          <div>
            <p className="m-0 mb-1 text-xs text-ink-2">{t("typeFamilyLatin")}</p>
            <p className="m-0 font-latin text-xl">{t("sampleText")}</p>
          </div>
          <div dir="rtl" lang="ar">
            <p className="m-0 mb-1 text-xs text-ink-2">{t("typeFamilyArabic")}</p>
            <p className="m-0 font-arabic text-xl">{ar.devKit.sampleText}</p>
          </div>
        </div>
      </section>

      <section className="mb-16">
        <h2 className="m-0 mb-4 text-lg font-semibold">{t("spaceHeading")}</h2>
        <div className="flex flex-wrap items-end gap-3">
          {spaceScale.map((value) => (
            <div key={value} className="flex flex-col items-center gap-1">
              <div className="bg-accent" style={{ width: value, height: value }} />
              <span className="text-[0.7rem] text-ink-2 tabular-nums">
                <Raw>{`${value}px`}</Raw>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-16">
        <h2 className="m-0 mb-4 text-lg font-semibold">{t("radiusHeading")}</h2>
        <div className="flex flex-wrap gap-4">
          {radiusScale.map(([name, className]) => (
            <div key={name} className="flex flex-col items-center gap-2">
              <div className={`h-16 w-16 border border-line-strong bg-surface-sunken ${className}`} />
              <span className="text-[0.7rem] text-ink-2">
                <Raw>{`--radius-${name}`}</Raw>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-16">
        <h2 className="m-0 mb-4 text-lg font-semibold">{t("shadowHeading")}</h2>
        <div className="flex flex-wrap gap-8">
          {shadowScale.map(([name, className]) => (
            <div key={name} className="flex flex-col items-center gap-3 p-4">
              <div className={`h-16 w-16 rounded-md bg-surface ${className}`} />
              <span className="text-[0.7rem] text-ink-2">
                <Raw>{`--shadow-${name}`}</Raw>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="m-0 mb-1 text-lg font-semibold">{t("componentsHeading")}</h2>
        <p className="m-0 mb-6 max-w-[68ch] text-sm text-ink-2">{t("componentsCaption")}</p>
        <div className="grid gap-8 md:grid-cols-2">
          {panels.map((panel) => (
            <NextIntlClientProvider key={panel.locale} locale={panel.locale} messages={panel.messages}>
              <div dir={panel.dir} lang={panel.locale} className="border border-line p-6">
                <p className="m-0 mb-5 text-xs font-semibold text-ink-2">{panel.label}</p>
                <p className="display-md mb-6">{panel.messages.devKit.sampleText}</p>
                {sample && sampleFraming ? (
                  <div className="mb-6 flex w-full justify-center bg-tile py-8">
                    <div className="w-40">
                      <FramedArtwork
                        image={sample.image}
                        alt={sample.alt[panel.locale]}
                        resolved={sampleFraming.resolved}
                        frameHex={sampleFraming.frameHex}
                        mountHex={sampleFraming.mountHex}
                        sizes="160px"
                      />
                    </div>
                  </div>
                ) : null}
                <div className="mb-6 flex flex-wrap items-center gap-3">
                  <Button>{panel.messages.devKit.sampleButtonPrimary}</Button>
                  <Button variant="secondary">{panel.messages.devKit.sampleButtonSecondary}</Button>
                  <Button variant="quiet">{panel.messages.devKit.sampleButtonQuiet}</Button>
                  <Button loading>{panel.messages.devKit.sampleButtonPrimary}</Button>
                  <Button disabled>{panel.messages.devKit.sampleButtonPrimary}</Button>
                </div>
                <Notice tone="success" title={panel.messages.devKit.sampleNoticeTitle} className="mb-6">
                  {panel.messages.devKit.sampleNoticeBody}
                </Notice>
                <TextField
                  id={`kit-phone-${panel.locale}`}
                  label={panel.messages.devKit.sampleFieldLabel}
                  hint={panel.messages.devKit.sampleFieldHint}
                  type="tel"
                  dir="ltr"
                  className="mb-4"
                />
                <TextField
                  id={`kit-phone-error-${panel.locale}`}
                  label={panel.messages.devKit.sampleFieldLabel}
                  error={panel.messages.devKit.sampleFieldError}
                  type="tel"
                  dir="ltr"
                  className="mb-6"
                />
                <LanguageSwitch />
              </div>
            </NextIntlClientProvider>
          ))}
        </div>
      </section>
    </div>
  );
}
