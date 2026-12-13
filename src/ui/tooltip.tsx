"use client";
/**
 * Tooltip — short label (+ optional shortcut) for a focusable trigger. Shows on hover after a short delay
 * and immediately on keyboard focus; once one tooltip is open, neighbours open instantly (tool rails).
 * Never put essential information or interactive content in a tooltip.
 */
import {
  Tooltip as RACTooltip,
  TooltipTrigger as RACTooltipTrigger,
  type TooltipProps as RACTooltipProps,
  type TooltipTriggerComponentProps,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Kbd } from "./kbd";
import { popMotion } from "./overlay-styles";
import { useSurfaceAttributes } from "./surface";

export function TooltipTrigger({ delay = 500, closeDelay = 150, ...props }: TooltipTriggerComponentProps) {
  return <RACTooltipTrigger delay={delay} closeDelay={closeDelay} {...props} />;
}

export interface TooltipProps extends Omit<RACTooltipProps, "children" | "className"> {
  children: ReactNode;
  /** Shortcut in "mod+shift+z" notation, shown after the label. */
  shortcut?: string;
  className?: string;
}

export function Tooltip({ children, shortcut, offset = 6, className, ...props }: TooltipProps) {
  const surface = useSurfaceAttributes();
  return (
    <RACTooltip
      offset={offset}
      {...surface}
      {...props}
      className={cx(
        "pointer-events-none z-50 flex max-w-64 items-center gap-2 rounded-(--ui-r-control) border px-2.5 py-1.5 font-text shadow-[var(--ui-shadow-float)]",
        "border-(color:--ui-tooltip-border) bg-(color:--ui-tooltip-bg) text-(color:--ui-tooltip-ink)",
        "text-(length:--ui-fs-xs) leading-snug",
        popMotion,
        className,
      )}
    >
      <span>{children}</span>
      {shortcut ? <Kbd shortcut={shortcut} className="opacity-60" /> : null}
    </RACTooltip>
  );
}
