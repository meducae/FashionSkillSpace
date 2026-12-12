"use client";
/**
 * Popover — the floating panel used by Select, ComboBox, Menu, ColorSwatchButton, and for custom content
 * (DialogTrigger + Popover + Dialog). Renders on the surface it was opened from (see surface.tsx).
 */
import { Popover as RACPopover, composeRenderProps, type PopoverProps as RACPopoverProps } from "react-aria-components";
import { forwardRef } from "react";
import { cx } from "./cx";
import { overlaySurface, popMotion } from "./overlay-styles";
import { useSurfaceAttributes } from "./surface";

export type PopoverProps = RACPopoverProps;

export const Popover = forwardRef<HTMLElement, PopoverProps>(function Popover({ className, offset = 4, ...props }, ref) {
  const surface = useSurfaceAttributes();
  return (
    <RACPopover
      ref={ref}
      offset={offset}
      {...surface}
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(overlaySurface, popMotion, "max-h-[min(var(--visual-viewport-height),480px)] overflow-auto", cn),
      )}
    />
  );
});
