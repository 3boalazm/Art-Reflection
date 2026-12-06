import Image from "next/image";

import type { HomeArtwork } from "@/components/content/home-mock-data";

export function ArtworkCard({
  work,
  locale,
  sampleLabel,
}: {
  work: HomeArtwork;
  locale: "en" | "ar";
  sampleLabel: string;
}) {
  return (
    <article
      aria-labelledby={`artwork-${work.id}-title`}
      className="overflow-hidden rounded-lg border border-line bg-surface"
    >
      <div className="relative aspect-[4/5] overflow-hidden" style={{ backgroundColor: work.swatch }}>
        <span className="absolute start-3 top-3 z-10 rounded-full bg-ink/85 px-2.5 py-1 text-xs font-semibold text-ground">
          {sampleLabel}
        </span>
        <Image
          src={`/images/art/${work.image}`}
          alt={work.alt[locale]}
          fill
          sizes="(min-width: 960px) 23vw, (min-width: 540px) 46vw, 92vw"
          className="object-cover"
        />
      </div>
      <div className="p-4">
        <h3 id={`artwork-${work.id}-title`} className="m-0 mb-1 text-base font-bold">
          {work.title[locale]}
        </h3>
        <p className="m-0 text-[0.9rem] text-ink-2">{work.meta[locale]}</p>
      </div>
    </article>
  );
}
