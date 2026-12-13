/**
 * Button styles, v2 Soft UI — OWNER: atelier-components. Pure (no "use client"), so server components can style a
 * plain <a> or Next <Link> as a button: <Link className={buttonStyles({ variant: "primary" })} href="…">.
 *
 * Distinct roles (redesign brief §07), never one style for everything:
 *   primary        — the one decisive action in a view (save version, request review, publish brief): the inverse PILL
 *                    (warm off-white on dark planes, ink on mist)
 *   secondary      — a supporting action: a surface-2 fill, no outline
 *   tertiary/quiet — low emphasis (cancel, view all, panel actions): text, with a tone that appears on hover
 *   danger         — a destructive action, QUIET at rest (danger text, a danger tint on hover)
 *   danger-strong  — the filled confirm inside AlertDialog only: destruction stays quiet until it is confirmed
 *   contextual     — tools on floating/contextual toolbars: ink text, a tone on hover
 *   link           — inline text action
 * Tactile: colour changes on hover in 120 ms, a 2 % press-in with the spring easing (scale only), and a real pending state
 * in <Button isPending>. Sizes follow the surface density (src/ui/ui.css): md is 42 px on paper, 30 px in the studio.
 */
import { cx } from "./cx";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "tertiary"
  | "quiet"
  | "danger"
  | "danger-strong"
  | "contextual"
  | "link";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

const BASE =
  "relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-text font-medium " +
  "border border-transparent cursor-default " +
  // Colour eases out; the press/release scale uses identity's spring (tactile, ≤ 180 ms).
  "[transition:background-color_var(--a-dur-1)_var(--a-ease-out),color_var(--a-dur-1)_var(--a-ease-out),opacity_var(--a-dur-1)_var(--a-ease-out),text-decoration-color_var(--a-dur-1)_var(--a-ease-out),scale_160ms_var(--a-ease-spring)] " +
  "data-pressed:scale-[0.98] data-disabled:opacity-40 data-pending:cursor-progress";

const tertiary =
  "bg-transparent text-ink-2 data-hovered:bg-(color:--ui-tone-2) data-hovered:text-ink data-pressed:bg-(color:--ui-tone-3) data-pressed:text-ink";

const VARIANT: Record<ButtonVariant, string> = {
  // The warm off-white pill on dark planes (ink pill on mist): the one decisive action. Ember is never the primary.
  primary:
    "bg-surface-inverse text-ink-inverse data-hovered:bg-surface-inverse/88 data-pressed:bg-surface-inverse/80",
  secondary:
    "bg-(color:--ui-fill) text-ink data-hovered:bg-(color:--ui-fill-hover) data-pressed:bg-(color:--ui-fill-press)",
  tertiary,
  quiet: tertiary,
  // Quiet danger: on hover/press the text deepens toward ink (more contrast on light AND dark planes, QA-025) while
  // the tint stays light.
  danger:
    "bg-transparent text-danger " +
    "data-hovered:bg-danger/8 data-hovered:text-[color-mix(in_srgb,var(--a-danger)_82%,var(--a-ink))] " +
    "data-pressed:bg-danger/12 data-pressed:text-[color-mix(in_srgb,var(--a-danger)_72%,var(--a-ink))]",
  // Hover/press mix toward ink (never toward transparent): darker on paper, lighter on the dark studio,
  // so text contrast only ever increases (QA-011).
  "danger-strong":
    "bg-danger text-ink-inverse " +
    "data-hovered:bg-[color-mix(in_srgb,var(--a-danger)_86%,var(--a-ink))] " +
    "data-pressed:bg-[color-mix(in_srgb,var(--a-danger)_74%,var(--a-ink))]",
  contextual: "bg-transparent text-ink data-hovered:bg-(color:--ui-tone-2) data-pressed:bg-(color:--ui-tone-3)",
  link:
    "bg-transparent px-0 text-ink underline decoration-line-strong decoration-1 underline-offset-[0.3em] " +
    "data-hovered:decoration-ink data-pressed:text-ink-2 data-pressed:scale-100",
};

/** Shape per role: the primary is a pill; the others soften with their size (brief §06). */
const SHAPE: Record<ButtonVariant, string> = {
  primary: "rounded-pill",
  secondary: "rounded-(--ui-r-button)",
  tertiary: "rounded-(--ui-r-button)",
  quiet: "rounded-(--ui-r-button)",
  danger: "rounded-(--ui-r-button)",
  "danger-strong": "rounded-(--ui-r-button)",
  contextual: "rounded-(--ui-r-control)",
  link: "rounded-(--ui-r-control)",
};

const SIZE: Record<ButtonSize, string> = {
  xs: "h-(--ui-h-xs) gap-1 text-(length:--ui-fs-xs)",
  sm: "h-(--ui-h-sm) gap-(--ui-gap) text-(length:--ui-fs-sm)",
  md: "h-(--ui-h-md) gap-(--ui-gap) text-(length:--ui-fs-md)",
  lg: "h-(--ui-h-lg) gap-(--ui-gap) text-(length:--ui-fs-lg)",
};

const PAD: Record<ButtonSize, string> = {
  xs: "px-(--ui-px-xs)",
  sm: "px-(--ui-px-sm)",
  md: "px-(--ui-px-md)",
  lg: "px-(--ui-px-lg)",
};

/** Primary pills get a little more horizontal room. */
const PILL_PAD: Record<ButtonSize, string> = {
  xs: "px-[calc(var(--ui-px-xs)+2px)]",
  sm: "px-[calc(var(--ui-px-sm)+4px)]",
  md: "px-[calc(var(--ui-px-md)+4px)]",
  lg: "px-[calc(var(--ui-px-lg)+6px)]",
};

/** Square, icon-only footprint per size; icon buttons are circles (brief §06). */
const ICON_ONLY: Record<ButtonSize, string> = {
  xs: "w-(--ui-h-xs)",
  sm: "w-(--ui-h-sm)",
  md: "w-(--ui-h-md)",
  lg: "w-(--ui-h-lg)",
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
}

export function buttonStyles({ variant = "secondary", size = "md", iconOnly = false, className }: ButtonStyleOptions = {}) {
  const isLink = variant === "link";
  return cx(
    BASE,
    VARIANT[variant],
    // Shape: icon buttons are circles; otherwise per role.
    iconOnly ? "rounded-pill" : SHAPE[variant],
    // Icons rest at ink-3 and rise to ink on hover; a destructive icon turns danger on hover.
    iconOnly && (variant === "quiet" || variant === "tertiary") && "text-ink-3",
    iconOnly && variant === "danger" && "text-ink-3 data-hovered:text-danger",
    !isLink && SIZE[size],
    !isLink && (iconOnly ? cx(ICON_ONLY[size], "px-0") : variant === "primary" ? PILL_PAD[size] : PAD[size]),
    className,
  );
}
