import Image from "next/image";

import type { HomeArtwork } from "@/components/content/home-mock-data";

export function ArtworkCard({
  work,
  locale,
  placeholderLabel,
  newLabel,
  fromWord,
  egp,
}: {
  work: HomeArtwork;
  locale: "en" | "ar";
  placeholderLabel: string;
  newLabel: string;
  fromWord: string;
  egp: string;
}) {
  const priceMajor = Math.round(work.priceFromMinor / 100).toLocaleString("en-US");

  return (
    <div className="group overflow-hidden rounded-lg border border-line bg-surface transition-[border-color,transform,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:border-line-strong hover:shadow-card">
      <div className="relative aspect-[4/5] overflow-hidden" style={{ backgroundColor: work.swatch }}>
        <span className="absolute start-3 top-3 z-10 rounded-full bg-ink/78 px-2.5 py-0.5 text-[0.68rem] tracking-wide text-ground uppercase">
          {placeholderLabel}
        </span>
        {work.isNew ? (
          <span className="absolute end-3 top-3 z-10 rounded-full bg-accent px-2.5 py-0.5 text-[0.68rem] font-bold tracking-wide text-on-accent uppercase">
            {newLabel}
          </span>
        ) : null}
        <Image
          src={`/images/art/${work.image}`}
          alt={work.alt[locale]}
          fill
          sizes="(min-width: 960px) 23vw, (min-width: 540px) 46vw, 92vw"
          className="object-cover transition-transform duration-400 ease-out group-hover:scale-[1.06]"
        />
      </div>
      <div className="p-4">
        <p className="m-0 mb-0.5 text-base font-bold">{work.title[locale]}</p>
        {/* ink-2, not ink-3: at 0.85rem this is body-size text, and ink-3
            (≈3.9:1 on ground) is reserved for large text / UI only (DESIGN.md). */}
        <p className="m-0 mb-3 text-[0.85rem] text-ink-2">{work.meta[locale]}</p>
        <p className="m-0 text-[0.95rem] font-bold">
          {fromWord} <span className="tabular-nums">{priceMajor}</span> {egp}
        </p>
      </div>
    </div>
  );
}
