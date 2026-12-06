"use client";

import { useTranslations } from "next-intl";

import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";
import { WALL_NAME_MAX } from "@/lib/walls/studio-state";

import type { PieceView } from "./studio-types";

/** The wall's price as the pricing engine quoted it, already formatted. */
export interface SummaryTotals {
  subtotalText: string;
  /** Present when a bundle rule applies to the wall. */
  discount: { percentText: string; amountText: string } | null;
  totalText: string;
  /** The next bundle tier: how many framed pieces away, and what it gives. */
  nextTier: { piecesNeeded: number; percentText: string } | null;
}

export type AddOutcome = { ok: true } | { ok: false; title: string; detail: string | null; issues: string[] };

/**
 * What the wall costs and the way into the cart. The prices here are for
 * display: the cart prices the wall again on the server, and nothing this
 * panel shows is sent with it (D16).
 */
export function SummaryPanel({
  headingId,
  pieces,
  totals,
  preview,
  name,
  nameInputId,
  nameError,
  pending,
  outcome,
  outcomeId,
  locale,
  onName,
  onAdd,
}: {
  headingId: string;
  pieces: PieceView[];
  totals: SummaryTotals;
  preview: boolean;
  name: string;
  nameInputId: string;
  nameError: boolean;
  pending: boolean;
  outcome: AddOutcome | null;
  /** Focus lands here once an attempt to add the wall has an answer. */
  outcomeId: string;
  locale: AppLocale;
  onName: (name: string) => void;
  onAdd: () => void;
}) {
  const t = useTranslations("studio");
  const row = "flex items-baseline justify-between gap-4 py-2.5";

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="display-sm">
        {t("summary.heading")}
      </h2>

      {pieces.length === 0 ? (
        <p className="mt-1 text-[0.9375rem] text-ink-2">{t("summary.empty")}</p>
      ) : (
        <>
          <ul className="mt-3 border-t border-line">
            {pieces.map((piece) => (
              <li key={piece.id} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5">
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-semibold">{piece.title}</span>
                  <span className="label-text block">{piece.summary}</span>
                </span>
                <span className="shrink-0 text-[0.9375rem] whitespace-nowrap tabular-nums">{piece.priceText}</span>
              </li>
            ))}
          </ul>

          <dl className="text-[0.9375rem]">
            <div className={row}>
              <dt className="text-ink-2">{t("summary.subtotal")}</dt>
              <dd className="m-0 whitespace-nowrap tabular-nums">{totals.subtotalText}</dd>
            </div>
            {totals.discount ? (
              <div className={row}>
                <dt className="text-ink-2">{t("summary.discount", { percent: totals.discount.percentText })}</dt>
                <dd className="m-0 whitespace-nowrap text-success tabular-nums">{totals.discount.amountText}</dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-4 border-t border-line-strong py-3">
              <dt className="font-semibold">{t("summary.total")}</dt>
              <dd key={totals.totalText} className="display-sm motion-tick m-0 whitespace-nowrap tabular-nums">
                {totals.totalText}
              </dd>
            </div>
          </dl>

          {totals.nextTier ? (
            <p className="border-s-2 border-line-strong ps-3 text-sm text-ink">
              {t("summary.nextTier", {
                count: totals.nextTier.piecesNeeded,
                countText: formatNumber(totals.nextTier.piecesNeeded, locale),
                percent: totals.nextTier.percentText,
              })}
            </p>
          ) : null}
          <p className="label-text mt-3">{t("summary.delivery")}</p>
          {preview ? <p className="label-text">{t("summary.previewNote")}</p> : null}
        </>
      )}

      <form
        className="mt-6"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onAdd();
        }}
      >
        <TextField
          id={nameInputId}
          label={t("summary.name")}
          hint={t("summary.nameHint", { max: formatNumber(WALL_NAME_MAX, locale) })}
          error={nameError ? t("summary.nameRequired") : null}
          maxLength={WALL_NAME_MAX}
          autoComplete="off"
          enterKeyHint="done"
          value={name}
          onChange={(event) => onName(event.target.value)}
        />
        {/* On phones the same action lives in the bar at the bottom of the screen: one primary button at a time. */}
        <div className="mt-4 hidden lg:block">
          <Button type="submit" size="lg" block loading={pending}>
            {t("summary.add")}
          </Button>
        </div>
      </form>

      <div id={outcomeId} tabIndex={-1} className="scroll-mt-[52svh] outline-offset-4 lg:scroll-mt-28">
        {outcome?.ok ? (
          <Notice tone="success" title={t("summary.addedTitle")} live className="motion-sheet mt-4">
            <p>{t("summary.addedBody")}</p>
            <ButtonLink href="/cart" variant="quiet">
              {t("summary.viewCart")}
            </ButtonLink>
          </Notice>
        ) : null}
        {outcome && !outcome.ok ? (
          <Notice tone="error" title={outcome.title} live className="motion-sheet mt-4">
            {outcome.detail || outcome.issues.length > 0 ? (
              <>
                {outcome.detail ? <p>{outcome.detail}</p> : null}
                {outcome.issues.length > 0 ? (
                  <ul className="list-disc ps-5">
                    {outcome.issues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : null}
          </Notice>
        ) : null}
      </div>
    </section>
  );
}
