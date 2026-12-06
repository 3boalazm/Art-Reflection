"use client";

import { useTranslations } from "next-intl";
import { memo, useId, useMemo, useState } from "react";

import { FramedArtwork } from "@/components/physical/FramedArtwork";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import type { Framing } from "@/lib/catalog/framing";
import type { ArtworkImage } from "@/lib/catalog/types";
import { formatNumber } from "@/lib/format";
import type { AppLocale } from "@/lib/types";

/** A work as the picker lists it: in its default configuration, with that configuration's price. */
export interface ArtChoice {
  slug: string;
  title: string;
  alt: string;
  image: ArtworkImage;
  framing: Framing;
  summary: string;
  priceText: string;
}

/**
 * Folds a title for matching: case, Latin accents and Arabic vowel marks are
 * ignored, and the alef, yeh and teh-marbuta spellings people mix are treated
 * as one letter each.
 */
export function searchKey(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .trim();
}

/** How wide a work is drawn inside its square thumbnail tile. */
function thumbShare(framing: Framing): string {
  const { w, h } = framing.resolved.outer;
  return `${(78 * Math.min(1, w / h)).toFixed(2)}%`;
}

export function ArtThumb({ choice, className }: { choice: ArtChoice; className: string }) {
  return (
    <div className={className}>
      <div style={{ width: thumbShare(choice.framing) }}>
        <FramedArtwork
          image={choice.image}
          alt={choice.alt}
          resolved={choice.framing.resolved}
          frameHex={choice.framing.frameHex}
          mountHex={choice.framing.mountHex}
          sizes="96px"
          elevation="flat"
        />
      </div>
    </div>
  );
}

export const ArtPanel = memo(function ArtPanel({
  choices,
  counts,
  canAdd,
  pieceCount,
  locale,
  onAdd,
}: {
  choices: ArtChoice[];
  /** How many of each work are on the wall, by slug. */
  counts: Record<string, number>;
  canAdd: boolean;
  pieceCount: number;
  locale: AppLocale;
  onAdd: (slug: string) => void;
}) {
  const t = useTranslations("studio");
  const id = useId();
  const [query, setQuery] = useState("");

  const keyed = useMemo(() => choices.map((choice) => ({ choice, key: searchKey(choice.title) })), [choices]);
  const wanted = searchKey(query);
  const matches = wanted === "" ? keyed : keyed.filter((entry) => entry.key.includes(wanted));

  if (choices.length === 0) {
    return <Notice title={t("art.catalogEmptyTitle")}>{t("art.catalogEmptyBody")}</Notice>;
  }

  return (
    <div>
      <TextField
        id={`${id}-search`}
        label={t("art.search")}
        type="search"
        placeholder={t("art.searchPlaceholder")}
        autoComplete="off"
        enterKeyHint="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {canAdd ? null : (
        <Notice tone="warning" className="mt-4">
          {t("art.limit", { countText: formatNumber(pieceCount, locale) })}
        </Notice>
      )}

      {matches.length === 0 ? (
        <div className="mt-6">
          <p className="font-semibold">{t("art.noMatchTitle")}</p>
          <p className="mt-1 text-sm text-ink-2">{t("art.noMatchBody")}</p>
          <Button variant="secondary" className="mt-4" onClick={() => setQuery("")}>
            {t("art.clearSearch")}
          </Button>
        </div>
      ) : (
        <ul className="mt-4 border-t border-line">
          {matches.map(({ choice }) => {
            const count = counts[choice.slug] ?? 0;
            return (
              <li key={choice.slug} className="flex items-center gap-3 border-b border-line py-3">
                <ArtThumb choice={choice} className="flex size-16 shrink-0 items-center justify-center bg-tile" />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.9375rem] leading-snug font-semibold">{choice.title}</p>
                  <p className="label-text">{choice.summary}</p>
                  <p className="text-sm tabular-nums">{choice.priceText}</p>
                  {count > 0 ? (
                    <p className="label-text tabular-nums">{t("art.onWall", { count, countText: formatNumber(count, locale) })}</p>
                  ) : null}
                </div>
                <Button
                  variant="secondary"
                  className="shrink-0 px-3.5!"
                  disabled={!canAdd}
                  aria-label={t("art.addNamed", { title: choice.title })}
                  onClick={() => onAdd(choice.slug)}
                >
                  <Icon name="plus" className="size-4" />
                  {t("art.add")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
