"use client";

import { useTransition } from "react";

import { Icon } from "@/components/ui/Icon";
import { useRouter } from "@/i18n/navigation";

/** Sorting changes the URL like every other listing control; the select just navigates. */
export function SortSelect({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; href: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-3 text-sm text-ink-2">
      <span className="whitespace-nowrap">{label}</span>
      <span className="relative">
        <select
          value={value}
          aria-busy={pending || undefined}
          onChange={(event) => {
            const next = options.find((option) => option.value === event.target.value);
            if (next) {
              startTransition(() => router.replace(next.href, { scroll: false }));
            }
          }}
          className="h-11 appearance-none rounded-sm border border-line-strong bg-surface ps-3.5 pe-10 text-[0.9375rem] font-medium text-ink transition-colors duration-(--duration-hover) hover:border-ink-3 aria-busy:opacity-60"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" />
      </span>
    </label>
  );
}
