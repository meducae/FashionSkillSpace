"use client";
/**
 * ToggleButton / ToggleButtonGroup — tool modes (orbit · pan · annotate), view toggles, segmented choices.
 * In a group the selection indicator travels between items (RAC SharedElementTransition, 180 ms, no bounce).
 * Icon-only toggles must pass `label` (aria-label + tooltip) and may pass `shortcut`.
 */
import {
  SelectionIndicator,
  ToggleButton as RACToggleButton,
  ToggleButtonGroup as RACToggleButtonGroup,
  ToggleGroupStateContext,
  composeRenderProps,
  type Placement,
  type ToggleButtonGroupProps as RACToggleButtonGroupProps,
  type ToggleButtonProps as RACToggleButtonProps,
} from "react-aria-components";
import { forwardRef, useContext, type ReactNode } from "react";
import { cx } from "./cx";
import { ariaKeyShortcuts } from "./shortcut";
import { Tooltip, TooltipTrigger } from "./tooltip";
import { usePlatform } from "./use-platform";

type Size = "xs" | "sm" | "md" | "lg";

const SIZE: Record<Size, string> = {
  xs: "h-(--ui-h-xs) px-(--ui-px-xs) text-(length:--ui-fs-xs)",
  sm: "h-(--ui-h-sm) px-(--ui-px-sm) text-(length:--ui-fs-sm)",
  md: "h-(--ui-h-md) px-(--ui-px-md) text-(length:--ui-fs-md)",
  lg: "h-(--ui-h-lg) px-(--ui-px-lg) text-(length:--ui-fs-lg)",
};
const SQUARE: Record<Size, string> = {
  xs: "w-(--ui-h-xs) px-0",
  sm: "w-(--ui-h-sm) px-0",
  md: "w-(--ui-h-md) px-0",
  lg: "w-(--ui-h-lg) px-0",
};

export interface ToggleButtonProps extends Omit<RACToggleButtonProps, "children"> {
  icon?: ReactNode;
  /** Visible text, or — with `iconOnly` — the accessible name and tooltip. */
  label?: string;
  iconOnly?: boolean;
  shortcut?: string;
  size?: Size;
  tooltipPlacement?: Placement;
  children?: ReactNode;
}

export const ToggleButton = forwardRef<HTMLButtonElement, ToggleButtonProps>(function ToggleButton(
  { icon, label, iconOnly = false, shortcut, size = "sm", tooltipPlacement = "top", children, className, ...props },
  ref,
) {
  const platform = usePlatform();
  // The travelling indicator only exists inside a group; a standalone toggle uses a static selected fill.
  const inGroup = useContext(ToggleGroupStateContext) != null;
  const button = (
    <RACToggleButton
      ref={ref}
      {...props}
      aria-label={iconOnly ? label : props["aria-label"]}
      aria-keyshortcuts={shortcut ? ariaKeyShortcuts(shortcut, platform) : undefined}
      className={composeRenderProps(className, (cn) =>
        cx(
          "relative isolate inline-flex shrink-0 select-none items-center justify-center gap-(--ui-gap) rounded-xs font-text font-medium",
          "cursor-default text-ink-2 transition-colors duration-(--a-dur-1) ease-atelier-out",
          "data-hovered:text-ink data-hovered:not-data-selected:bg-(color:--ui-wash) data-selected:text-ink data-disabled:opacity-40",
          !inGroup && "data-selected:bg-(color:--ui-wash-strong)",
          "focus-visible:-outline-offset-1",
          SIZE[size],
          iconOnly && SQUARE[size],
          cn,
        ),
      )}
    >
      {inGroup ? (
        <SelectionIndicator className="absolute inset-0 -z-10 rounded-xs bg-(color:--ui-wash-strong) transition-[translate,width,height] duration-(--a-dur-2) ease-atelier-out" />
      ) : null}
      {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
      {!iconOnly ? <span className="truncate">{children ?? label}</span> : null}
    </RACToggleButton>
  );
  if (!iconOnly) return button;
  return (
    <TooltipTrigger>
      {button}
      <Tooltip placement={tooltipPlacement} shortcut={shortcut}>
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
});

export interface ToggleButtonGroupProps extends RACToggleButtonGroupProps {
  /** `segmented` draws a hairline container (choices); `rail` has none (tool rails inside a Toolbar). */
  variant?: "segmented" | "rail";
}

export function ToggleButtonGroup({ variant = "segmented", className, ...props }: ToggleButtonGroupProps) {
  return (
    <RACToggleButtonGroup
      {...props}
      className={composeRenderProps(className, (cn, { orientation }) =>
        cx(
          "inline-flex gap-px",
          orientation === "vertical" ? "flex-col" : "flex-row",
          variant === "segmented" && "rounded-xs border border-line p-px",
          cn,
        ),
      )}
    />
  );
}
