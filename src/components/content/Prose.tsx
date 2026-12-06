import type { CSSProperties, ReactNode } from "react";

/**
 * The reading layout for About and Help: a headline, then titled passages
 * set at a comfortable measure with hairlines between them.
 */
export function ProsePage({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <div className="shell pt-12 md:pt-20">
      <header className="max-w-4xl">
        <h1 className="display-lg motion-rise">{title}</h1>
        <p className="lede motion-rise mt-5 max-w-[56ch]" style={{ "--i": 1 } as CSSProperties}>
          {lede}
        </p>
      </header>
      <div className="mt-14 border-t border-line md:mt-20">{children}</div>
    </div>
  );
}

export function ProseSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="motion-reveal grid scroll-mt-24 gap-x-12 gap-y-3 border-b border-line py-9 md:grid-cols-12 md:py-12">
      <h2 className="display-sm md:col-span-4">{title}</h2>
      <div className="max-w-[62ch] text-[1.0625rem] leading-relaxed text-ink-2 md:col-span-8">{children}</div>
    </section>
  );
}
