/**
 * Button styles — OWNER: atelier-components. Pure (no "use client"), so server components can style a plain
 * <a> or Next <Link> as a button: <Link className={buttonStyles({ variant: "primary" })} href="…">.
 *
 * Variants
 *   primary   — ink slab; the one decisive action in a view (save version, approve, publish brief)
 *   secondary — hairline outline; the default
 *   quiet     — no chrome until hover; toolbars, panel headers, dense rows
 *   danger    — a destructive action, QUIET at rest (danger text, no fill): destruction stays quiet until confirmed
 *   danger-strong — the filled crimson confirm inside AlertDialog only
 *   link      — inline text action
 * Sizes follow the surface density (src/ui/ui.css): md is 40px on paper, 28px in the atelier.
 */
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger" | "danger-strong" | "link";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

const BASE =
  "relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-text font-medium " +
  "rounded-sm border transition-[background-color,border-color,color,opacity,text-decoration-color] " +
  "duration-(--a-dur-1) ease-atelier-out cursor-default " +
  "data-disabled:opacity-40 data-pending:cursor-progress";

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "border-ink bg-ink text-ink-inverse data-hovered:bg-ink/88 data-hovered:border-ink/88 data-pressed:bg-ink/76 data-pressed:border-ink/76",
  secondary:
    "border-line-strong bg-transparent text-ink data-hovered:border-ink-3 data-hovered:bg-(color:--ui-wash) data-pressed:bg-(color:--ui-wash-strong)",
  quiet:
    "border-transparent bg-transparent text-ink-2 data-hovered:bg-(color:--ui-wash) data-hovered:text-ink data-pressed:bg-(color:--ui-wash-strong) data-pressed:text-ink",
  danger:
    "border-transparent bg-transparent text-danger " +
    "data-hovered:border-line-strong data-hovered:bg-danger/10 data-pressed:bg-danger/16",
  // Hover/press mix toward ink (never toward transparent): darker on paper, lighter on the dark atelier,
  // so text contrast only ever increases (QA-011).
  "danger-strong":
    "border-danger bg-danger text-ink-inverse " +
    "data-hovered:border-[color-mix(in_srgb,var(--a-danger)_86%,var(--a-ink))] data-hovered:bg-[color-mix(in_srgb,var(--a-danger)_86%,var(--a-ink))] " +
    "data-pressed:border-[color-mix(in_srgb,var(--a-danger)_74%,var(--a-ink))] data-pressed:bg-[color-mix(in_srgb,var(--a-danger)_74%,var(--a-ink))]",
  link:
    "border-transparent bg-transparent px-0! h-auto! text-ink underline decoration-line-strong decoration-1 underline-offset-[0.3em] " +
    "data-hovered:decoration-ink data-pressed:text-ink-2",
};

const SIZE: Record<ButtonSize, string> = {
  xs: "h-(--ui-h-xs) px-(--ui-px-xs) gap-1 text-(length:--ui-fs-xs)",
  sm: "h-(--ui-h-sm) px-(--ui-px-sm) gap-(--ui-gap) text-(length:--ui-fs-sm)",
  md: "h-(--ui-h-md) px-(--ui-px-md) gap-(--ui-gap) text-(length:--ui-fs-md)",
  lg: "h-(--ui-h-lg) px-(--ui-px-lg) gap-(--ui-gap) text-(length:--ui-fs-lg)",
};

/** Square, icon-only footprint per size. */
const ICON_ONLY: Record<ButtonSize, string> = {
  xs: "w-(--ui-h-xs) px-0!",
  sm: "w-(--ui-h-sm) px-0!",
  md: "w-(--ui-h-md) px-0!",
  lg: "w-(--ui-h-lg) px-0!",
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
}

export function buttonStyles({ variant = "secondary", size = "md", iconOnly = false, className }: ButtonStyleOptions = {}) {
  return cx(
    BASE,
    VARIANT[variant],
    // Icons rest at ink-3 and rise to ink on hover (design-system §8); a destructive icon turns danger on hover.
    iconOnly && variant === "quiet" && "text-ink-3",
    iconOnly && variant === "danger" && "text-ink-3 data-hovered:border-transparent data-hovered:text-danger",
    variant === "link" ? undefined : SIZE[size],
    iconOnly && ICON_ONLY[size],
    className,
  );
}
