"use client";

import { useState } from "react";

export function MarqueeMotion({
  items,
  pauseLabel,
  resumeLabel,
}: {
  items: string[];
  pauseLabel: string;
  resumeLabel: string;
}) {
  const [paused, setPaused] = useState(false);

  return (
    <div className="flex items-center justify-between gap-4 overflow-hidden border-y border-on-dark/16 bg-dark-surface px-6 py-4">
      <div aria-hidden="true" className="min-w-0 flex-1 overflow-hidden">
        <div
          data-testid="marquee-track"
          className={`flex w-max gap-12 whitespace-nowrap [animation:var(--animate-marquee)] rtl:[animation-direction:reverse] motion-reduce:animate-none ${
            paused ? "[animation-play-state:paused]" : ""
          }`}
        >
          {items.map((item, index) => (
            <span
              key={`${item}-${index}`}
              className="inline-flex items-center gap-3 text-[0.95rem] text-on-dark-muted"
            >
              <span className="h-1 w-1 rounded-full bg-accent" />
              {item}
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        className="shrink-0 rounded-md border border-on-dark/30 px-3 py-2 text-sm font-semibold text-on-dark hover:bg-on-dark/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-dark"
      >
        {paused ? resumeLabel : pauseLabel}
      </button>
    </div>
  );
}
