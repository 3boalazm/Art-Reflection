"use client";

import { cn } from "@/lib/ui/cn";

import { Icon } from "./Icon";

/** A quantity control with labelled buttons and the number announced as it changes. */
export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  disabled = false,
  labels,
  className,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  labels: { decrease: string; increase: string; quantity: string };
  className?: string;
}) {
  const button =
    "inline-flex size-11 items-center justify-center text-ink transition-colors duration-(--duration-hover) ease-out hover:bg-surface-sunken active:scale-95 disabled:pointer-events-none disabled:text-ink-3";
  return (
    <div
      role="group"
      aria-label={labels.quantity}
      className={cn("inline-flex items-center rounded-sm border border-line-strong bg-surface", className)}
    >
      <button
        type="button"
        className={button}
        aria-label={labels.decrease}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Icon name="minus" className="size-4" />
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-base font-semibold tabular-nums">
        {value}
      </output>
      <button
        type="button"
        className={button}
        aria-label={labels.increase}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Icon name="plus" className="size-4" />
      </button>
    </div>
  );
}
