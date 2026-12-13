"use client";
/**
 * ToggleButton / ToggleButtonGroup — tool modes (orbit · pan · annotate), view toggles, segmented choices.
 * In a group the selection indicator travels between items (RAC SharedElementTransition, 180 ms, no bounce).
 * Icon-only toggles must pass `label` (aria-label + tooltip) and may pass `shortcut`.
 */
import {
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
import { MeasuredIndicator } from "./selection-indicator";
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

interface ToggleButtonBaseProps extends Omit<RACToggleButtonProps, "children"> {
  /**
   * `plain`: no fill and no tint when selected; the icon itself shows the state (visible/hidden, locked/unlocked).
   * Use for repeated per-row toggles, so a list never becomes a column of coloured tiles.
   */
  appearance?: "default" | "plain";
  icon?: ReactNode;
  shortcut?: string;
  size?: Size;
  tooltipPlacement?: Placement;
  children?: ReactNode;
}

/** Icon-only toggles must be named: `label` is required with `iconOnly` (aria-label + tooltip). */
export type ToggleButtonProps =
  | (ToggleButtonBaseProps & { iconOnly: true; label: string })
  | (ToggleButtonBaseProps & { iconOnly?: false; label?: string });

export const ToggleButton = forwardRef<HTMLButtonElement, ToggleButtonProps>(function ToggleButton(
  {
    icon,
    label,
    iconOnly = false,
    shortcut,
    size = "sm",
    tooltipPlacement = "top",
    appearance = "default",
    children,
    className,
    ...props
  },
  ref,
) {
  const platform = usePlatform();
  // In a single-select group the group draws one travelling indicator; otherwise a static selected fill.
  const group = useContext(ToggleGroupStateContext);
  const travelling = group?.selectionMode === "single";
  const button = (
    <RACToggleButton
      ref={ref}
      {...props}
      aria-label={iconOnly ? label : props["aria-label"]}
      aria-keyshortcuts={shortcut ? ariaKeyShortcuts(shortcut, platform) : undefined}
      className={composeRenderProps(className, (cn) =>
        cx(
          "relative isolate inline-flex shrink-0 select-none items-center justify-center gap-(--ui-gap) rounded-(--ui-r-control) in-data-[variant=segmented]:rounded-pill font-text font-medium",
          "cursor-default text-ink-2 transition-colors duration-(--a-dur-1) ease-atelier-out",
          "data-hovered:text-ink data-hovered:not-data-selected:bg-(color:--ui-wash) data-selected:text-ink data-disabled:opacity-40",
          appearance === "plain"
            ? "text-ink-3 data-selected:text-ink-3 data-hovered:text-ink"
            : cx(
                !travelling && "data-selected:bg-(color:--ui-wash-strong)",
                // An active tool's icon takes the selection colour (design-system §8); text toggles stay ink.
                iconOnly && "text-ink-3 data-selected:text-selection data-hovered:data-selected:text-selection",
              ),
          "focus-visible:-outline-offset-1",
          SIZE[size],
          iconOnly && SQUARE[size],
          cn,
        ),
      )}
    >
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

function GroupIndicator() {
  const state = useContext(ToggleGroupStateContext);
  if (!state || state.selectionMode !== "single") return null;
  return (
    <MeasuredIndicator
      selectedSelector="[data-selected]"
      itemSelector="button"
      selectionKey={[...state.selectedKeys].join("|")}
      className={cx(
        "-z-10 h-(--ind-h) w-(--ind-w) translate-x-(--ind-x) translate-y-(--ind-y) data-ready:duration-(--a-dur-2)",
        // rail: the active tool is tinted with the selection colour (its icon is `selection` too)
        "rounded-(--ui-r-control) bg-selection/15",
        "in-data-[variant=segmented]:rounded-pill in-data-[variant=segmented]:bg-(color:--ui-seg-thumb) in-data-[variant=segmented]:shadow-[var(--ui-shadow-raise)]",
      )}
    />
  );
}

export function ToggleButtonGroup({ variant = "segmented", className, children, ...props }: ToggleButtonGroupProps) {
  return (
    <RACToggleButtonGroup
      {...props}
      data-variant={variant}
      className={composeRenderProps(className, (cn, { orientation }) =>
        cx(
          "relative isolate inline-flex gap-px",
          orientation === "vertical" ? "flex-col" : "flex-row",
          variant === "segmented" && "rounded-pill bg-(color:--ui-seg-track) p-[3px]",
          cn,
        ),
      )}
    >
      {composeRenderProps(children, (c) => (
        <>
          {c}
          <GroupIndicator />
        </>
      ))}
    </RACToggleButtonGroup>
  );
}
