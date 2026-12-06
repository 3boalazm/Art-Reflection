"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import type { IssueCode, IssueSeverity } from "@/lib/walls/types";
import { cn } from "@/lib/ui/cn";

/** One rule of 04 §8 as it applies to this wall: its message once, with every piece involved. */
export interface CheckRow {
  code: IssueCode;
  severity: IssueSeverity;
  text: string;
  pieces: { id: string; title: string }[];
}

/** What "make it fit" can do for a layout larger than its wall. */
export type FitOffer = { kind: "action"; label: string } | { kind: "none" };

/**
 * The wall's checks. A problem that blocks the cart and a suggestion differ
 * in three ways, not just colour: the rule's edge (solid or dashed), the icon
 * and the written label. The same pair of styles outlines the pieces on the wall.
 */
export function ChecksPanel({
  id,
  rows,
  errorCount,
  warningCount,
  hasPieces,
  blocked,
  fit,
  locale,
  onShow,
  onFit,
}: {
  /** Focus lands here when the add-to-cart button has to explain itself. */
  id: string;
  rows: CheckRow[];
  errorCount: number;
  warningCount: number;
  hasPieces: boolean;
  /** Set when "Add wall to cart" was pressed and could not go ahead. */
  blocked: "issues" | "needPieces" | null;
  fit: FitOffer | null;
  locale: AppLocale;
  onShow: (pieceId: string) => void;
  onFit: () => void;
}) {
  const t = useTranslations("studio");
  const headingId = `${id}-heading`;
  const counts = [
    errorCount > 0 ? t("checks.errors", { count: errorCount, countText: formatNumber(errorCount, locale) }) : null,
    warningCount > 0 ? t("checks.warnings", { count: warningCount, countText: formatNumber(warningCount, locale) }) : null,
  ].filter((entry): entry is string => entry !== null);
  const status = !hasPieces ? t("checks.empty") : counts.length === 0 ? t("checks.clear") : counts.join(" · ");

  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={headingId}
      className="scroll-mt-[52svh] outline-offset-8 lg:scroll-mt-28"
    >
      <h2 id={headingId} className="display-sm">
        {t("checks.heading")}
      </h2>
      <p className="mt-1 flex items-start gap-2 text-[0.9375rem] text-ink-2">
        {hasPieces && counts.length === 0 ? <Icon name="check" className="mt-0.5 text-success" /> : null}
        <span>{status}</span>
      </p>

      {blocked ? (
        <Notice tone={blocked === "issues" ? "error" : "warning"} live className="mt-4">
          {blocked === "issues" ? t("checks.blocked") : t("checks.needPieces")}
        </Notice>
      ) : null}

      {rows.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-3">
          {rows.map((row) => {
            const error = row.severity === "error";
            return (
              <li
                key={row.code}
                className={cn("flex gap-3 border-s-2 py-1 ps-3", error ? "border-solid border-error" : "border-dashed border-warning")}
              >
                <Icon name={error ? "alert" : "info"} className={cn("mt-0.5", error ? "text-error" : "text-warning")} />
                <div className="min-w-0">
                  <p className={cn("text-xs font-semibold", error ? "text-error" : "text-warning")}>
                    {error ? t("checks.error") : t("checks.warning")}
                  </p>
                  <p className="text-[0.9375rem] leading-snug">{row.text}</p>

                  {row.pieces.length > 0 ? (
                    <ul aria-label={t("checks.show")} className="mt-1 flex flex-wrap gap-x-4">
                      {row.pieces.map((piece) => (
                        <li key={piece.id}>
                          <Button variant="quiet" className="text-sm!" onClick={() => onShow(piece.id)}>
                            {piece.title}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {row.code === "GROUP_LARGER_THAN_WALL" && fit ? (
                    fit.kind === "action" ? (
                      <Button variant="secondary" className="mt-2" onClick={onFit}>
                        {fit.label}
                      </Button>
                    ) : (
                      <p className="label-text mt-1">{t("checks.fitNone")}</p>
                    )
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
