import type { ReactNode } from "react";

import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/ui/cn";

/**
 * One option of a radio group, in the product page's "choice" style: a real
 * radio input inside a 48px label. The chosen option has a heavier border and
 * a tick, so the state never rests on colour alone.
 */
const CHOICE =
  "relative flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border border-line-strong bg-surface px-3.5 py-2.5 text-[0.9375rem] transition-[border-color,box-shadow,background-color,transform] duration-(--duration-hover) ease-out hover:border-ink active:scale-[0.98] has-checked:border-ink has-checked:shadow-[inset_0_0_0_1px_var(--color-ink)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-surface-sunken has-disabled:text-ink-3";

export function StudioChoice({
  name,
  value,
  checked,
  disabled = false,
  onSelect,
  children,
  className,
}: {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn(CHOICE, className)}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="peer sr-only"
      />
      {children}
      <Icon
        name="check"
        className="ms-auto size-4 text-ink opacity-0 transition-opacity duration-(--duration-hover) peer-checked:opacity-100"
      />
    </label>
  );
}

/** A colour sample beside an option's name. The colour is content data (a frame, a mount, a wall paint). */
export function Swatch({ hex, className }: { hex: string | null; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("size-6 shrink-0 border", hex === null ? "border-dashed border-ink-3" : "border-line-strong", className)}
      style={hex === null ? undefined : { backgroundColor: hex }}
    />
  );
}

export const LEGEND = "mb-3 text-sm font-semibold text-ink";
