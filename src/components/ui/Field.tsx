import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/ui/cn";

import { Icon } from "./Icon";

/**
 * Form fields with a visible label, an optional hint and an error line that
 * the control points at (`aria-describedby`). Inputs are 16px so phones
 * don't zoom, and 48px tall so they are easy to hit.
 */
const CONTROL =
  "block w-full rounded-sm border border-line-strong bg-surface px-3.5 text-base text-ink transition-[border-color,box-shadow] duration-(--duration-hover) ease-out placeholder:text-ink-3 hover:border-ink-3 focus:border-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:bg-surface-sunken disabled:text-ink-3 aria-invalid:border-error";

interface Shell {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  optionalLabel?: string;
  className?: string;
}

function FieldShell({ id, label, hint, error, optionalLabel, className, children }: Shell & { children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-semibold text-ink">
        <span>{label}</span>
        {optionalLabel ? <span className="font-normal text-ink-3">{optionalLabel}</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-2">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-sm text-error">
          <Icon name="alert" className="mt-0.5 size-4" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, hint?: string, error?: string | null) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

export function TextField({
  id,
  label,
  hint,
  error,
  optionalLabel,
  className,
  ...rest
}: Shell & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(CONTROL, "h-12")}
        {...rest}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  id,
  label,
  hint,
  error,
  optionalLabel,
  className,
  ...rest
}: Shell & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(CONTROL, "min-h-24 py-3")}
        {...rest}
      />
    </FieldShell>
  );
}

export function SelectField({
  id,
  label,
  hint,
  error,
  optionalLabel,
  className,
  children,
  ...rest
}: Shell & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "className">) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={cn(CONTROL, "h-12 appearance-none pe-10")}
          {...rest}
        >
          {children}
        </select>
        <Icon name="chevronDown" className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-2" />
      </div>
    </FieldShell>
  );
}
