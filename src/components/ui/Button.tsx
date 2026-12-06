import type { ButtonHTMLAttributes, ComponentProps } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/ui/cn";

/**
 * The one button pair (DESIGN.md "Components"): `primary` is the page's
 * single accent action, `secondary` is the outlined alternative, `quiet`
 * is a text action. Square-shouldered on purpose: a gallery label, not a pill.
 */
export type ButtonVariant = "primary" | "secondary" | "quiet" | "onDark";
export type ButtonSize = "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-sm font-semibold transition-[background-color,color,border-color,transform] duration-(--duration-hover) ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45 aria-busy:cursor-progress";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-strong",
  secondary: "border border-line-strong bg-transparent text-ink hover:border-ink hover:bg-ink hover:text-ground",
  quiet: "text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink",
  onDark: "bg-on-dark text-dark hover:bg-surface",
};

const SIZE: Record<ButtonSize, string> = {
  md: "min-h-11 px-5 text-[0.9375rem]",
  lg: "min-h-13 px-7 text-base",
};

export function buttonClass({
  variant = "primary",
  size = "md",
  block = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
} = {}): string {
  return cn(BASE, VARIANT[variant], variant === "quiet" ? "min-h-11" : SIZE[size], block && "w-full", className);
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-4 animate-spin-slow rounded-full border-2 border-current border-e-transparent"
    />
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  /** Keeps the label and adds a spinner; the button ignores clicks meanwhile. */
  loading?: boolean;
}

export function Button({
  variant,
  size,
  block,
  loading = false,
  className,
  children,
  type = "button",
  disabled,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, block, className })}
      aria-busy={loading || undefined}
      disabled={disabled}
      onClick={loading ? (event) => event.preventDefault() : onClick}
      {...rest}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  block,
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; block?: boolean }) {
  return <Link className={buttonClass({ variant, size, block, className })} {...rest} />;
}
