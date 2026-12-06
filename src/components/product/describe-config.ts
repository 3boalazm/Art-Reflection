import type { AppLocale, Bilingual } from "@/lib/types";

/**
 * "A3 · Oak frame · White mount" in the reader's language. Takes the
 * `config` namespace translator so server and client components share it.
 */
type ConfigTranslator = (
  key: "summaryMounted" | "summaryFramed" | "summaryUnframed",
  values: Record<string, string>,
) => string;

export function describeConfig(
  t: ConfigTranslator,
  locale: AppLocale,
  parts: { size: string; frameName: Bilingual | null; mountName: Bilingual | null },
): string {
  if (parts.frameName && parts.mountName) {
    return t("summaryMounted", { size: parts.size, frame: parts.frameName[locale], mount: parts.mountName[locale] });
  }
  if (parts.frameName) {
    return t("summaryFramed", { size: parts.size, frame: parts.frameName[locale] });
  }
  return t("summaryUnframed", { size: parts.size });
}
