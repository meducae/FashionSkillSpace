"use client";
/**
 * IconButton — an icon-only Button that is always named: `label` becomes aria-label and the tooltip text,
 * `shortcut` ("mod+shift+z") is shown in the tooltip and exposed as aria-keyshortcuts.
 */
import { forwardRef, type ReactNode } from "react";
import type { Placement } from "react-aria-components";
import { Button, type ButtonProps } from "./button";
import { ariaKeyShortcuts } from "./shortcut";
import { Tooltip, TooltipTrigger } from "./tooltip";
import { usePlatform } from "./use-platform";

export interface IconButtonProps
  extends Omit<ButtonProps, "children" | "icon" | "iconEnd" | "iconOnly" | "aria-label" | "variant"> {
  /** Required accessible name, also the tooltip text. */
  label: string;
  icon: ReactNode;
  variant?: "quiet" | "secondary" | "primary" | "danger";
  /** Shortcut in "mod+shift+z" notation. */
  shortcut?: string;
  /** Set false to suppress the tooltip (e.g. when a visible label is adjacent). */
  showTooltip?: boolean;
  tooltipPlacement?: Placement;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, shortcut, variant = "quiet", size = "sm", showTooltip = true, tooltipPlacement = "top", ...props },
  ref,
) {
  const platform = usePlatform();
  const button = (
    <Button
      ref={ref}
      {...props}
      variant={variant}
      size={size}
      iconOnly
      icon={icon}
      aria-label={label}
      aria-keyshortcuts={shortcut ? ariaKeyShortcuts(shortcut, platform) : undefined}
    />
  );
  if (!showTooltip) return button;
  return (
    <TooltipTrigger>
      {button}
      <Tooltip placement={tooltipPlacement} shortcut={shortcut}>
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
});
