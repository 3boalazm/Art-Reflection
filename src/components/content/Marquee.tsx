import { getLocale } from "next-intl/server";

import { marquee } from "@/components/content/home-mock-data";

export async function Marquee() {
  const locale = (await getLocale()) as "en" | "ar";
  const items = marquee[locale];
  const doubled = [...items, ...items];

  return (
    <div aria-hidden="true" className="overflow-hidden border-y border-on-dark/16 bg-dark-surface py-4">
      <div
        className="flex w-max gap-12 whitespace-nowrap [animation:var(--animate-marquee)] rtl:[animation-direction:reverse] hover:[animation-play-state:paused]"
      >
        {doubled.map((item, index) => (
          <span
            key={index}
            className="inline-flex items-center gap-3 text-[0.95rem] text-on-dark-muted"
          >
            <span className="h-1 w-1 rounded-full bg-accent" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
