"use client";

import { useTranslations } from "next-intl";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("common");

  return (
    <main style={{ padding: "2rem" }}>
      <h1>{t("errorTitle")}</h1>
      <button type="button" onClick={reset}>
        {t("errorRetry")}
      </button>
    </main>
  );
}
