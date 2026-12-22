"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Mark } from "./mark";
import { Tooltip } from "./tooltip";

const BASE =
  "min-h-target rounded-control border text-label font-medium transition-[color,background-color,border-color,scale] select-none active:not-data-disabled:scale-98";

const VARIANTS = {
  /** Hauptaktion, höchstens eine pro Bereich. */
  primary:
    "border-transparent bg-accent text-on-fill not-data-disabled:hover:bg-accent-hover not-data-disabled:active:bg-accent-hover",
  standard:
    "border-transparent bg-surface-raised not-data-disabled:hover:bg-surface-hover not-data-disabled:active:bg-surface-hover",
  /** Wo `surface-raised` sich nicht abhebt oder zu laut wäre. */
  outline:
    "border-line-strong not-data-disabled:hover:bg-surface-raised not-data-disabled:active:bg-surface-raised",
  danger:
    "border-transparent bg-danger text-on-fill not-data-disabled:hover:bg-danger-hover not-data-disabled:active:bg-danger-hover",
};

const DISABLED =
  "data-disabled:border-transparent data-disabled:bg-surface-hover data-disabled:text-ink-muted";

type ButtonProps = Omit<ComponentProps<"button">, "children"> & {
  children: ReactNode;
  variant?: keyof typeof VARIANTS;
  icon?: ReactNode;
  /**
   * Lädt gerade. Wer laden kann, übergibt immer einen Wert, auch `false`: Der Button hält
   * dann links Platz für das Zeichen frei und ändert seine Breite nicht.
   */
  busy?: boolean;
};

export function Button({
  variant = "standard",
  icon,
  busy,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const padding = icon ? "pr-4 pl-3" : busy === undefined ? "px-4" : "px-8";
  return (
    <BaseButton
      {...props}
      disabled={disabled || busy}
      // Der Fokus bleibt auf dem Button, während er lädt.
      focusableWhenDisabled={busy}
      aria-busy={busy}
      className={`${BASE} ${VARIANTS[variant]} ${busy ? "" : DISABLED} flex items-center justify-center gap-2 ${padding} ${className}`}
    >
      {icon ? (
        <span className="grid size-icon shrink-0 place-items-center">
          {busy ? (
            <Mark state="busy" tone="mono" className="size-icon" />
          ) : (
            icon
          )}
        </span>
      ) : null}
      <span className="relative">
        {busy && !icon && (
          <span className="absolute inset-y-0 right-full mr-2 flex items-center">
            <Mark state="busy" tone="mono" className="size-icon" />
          </span>
        )}
        {children}
      </span>
    </BaseButton>
  );
}

/** Führt zu einer anderen Seite und sieht aus wie ein `Button`. */
export function ButtonLink({
  variant = "standard",
  className = "",
  children,
  ...props
}: LinkProps & { variant?: "primary" | "standard" }) {
  return (
    <Link
      {...props}
      className={`${BASE} ${VARIANTS[variant]} flex items-center justify-center px-4 ${className}`}
    >
      {children}
    </Link>
  );
}

type LinkProps = Omit<ComponentProps<typeof Link>, "children"> & {
  children: ReactNode;
};

const ICON_VARIANTS = {
  /** Ohne Fläche, bis die Maus darüber ist. */
  quiet:
    "-outline-offset-2 border-transparent text-ink-muted hover:bg-surface-raised hover:text-ink active:bg-surface-raised active:text-ink",
  /** Auf einer Fläche, die selbst schon auf die Maus reagiert. */
  bare: "-outline-offset-2 border-transparent text-ink-muted hover:text-ink active:text-ink",
  primary: `${VARIANTS.primary} ${DISABLED}`,
  standard: VARIANTS.standard,
};

type IconButtonProps = Omit<
  ComponentProps<"button">,
  "children" | "aria-label"
> & {
  /** Name für Screenreader und Text des Tooltips. */
  label: string;
  /** Das Symbol. */
  children: ReactNode;
  variant?: keyof typeof ICON_VARIANTS;
  /** Steht in einem Toast: Der Tooltip liegt dann nicht dahinter. */
  inToast?: boolean;
};

/** Ein Symbol ohne Text. Welche das dürfen, steht in docs/design-system.md#icons. */
export function IconButton({
  label,
  variant = "quiet",
  className = "",
  inToast,
  children,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip label={label} inToast={inToast}>
      <BaseButton
        {...props}
        aria-label={label}
        className={`${BASE} ${ICON_VARIANTS[variant]} grid size-target shrink-0 place-items-center ${className}`}
      >
        {children}
      </BaseButton>
    </Tooltip>
  );
}

/** Ein Symbol, das zu einer anderen Seite führt. */
export function IconLink({
  label,
  children,
  ...props
}: Omit<LinkProps, "className" | "aria-label"> & { label: string }) {
  return (
    <Tooltip label={label}>
      <Link
        {...props}
        aria-label={label}
        className={`${BASE} ${ICON_VARIANTS.quiet} grid size-target shrink-0 place-items-center`}
      >
        {children}
      </Link>
    </Tooltip>
  );
}

/** Text, der zurückführt, ohne Fläche, bis die Maus darüber ist. */
export function QuietLink({ className = "", children, ...props }: LinkProps) {
  return (
    <Link
      {...props}
      className={`${BASE} ${ICON_VARIANTS.quiet} flex shrink-0 items-center ${className}`}
    >
      {children}
    </Link>
  );
}
