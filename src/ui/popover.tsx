"use client";
/**
 * Popover — the floating panel used by Select, ComboBox, Menu, ColorSwatchButton, and for custom content
 * (DialogTrigger + Popover + Dialog). Renders on the surface it was opened from (see surface.tsx).
 */
import { Popover as RACPopover, composeRenderProps, type PopoverProps as RACPopoverProps } from "react-aria-components";
import { forwardRef } from "react";
import { cx } from "./cx";
import { overlayShape, overlaySurface, popMotion } from "./overlay-styles";
import { useSurfaceAttributes } from "./surface";

export interface PopoverProps extends RACPopoverProps {
  /** `menu` for menus and option lists (tighter radius), `popover` for free content (default). */
  shape?: keyof typeof overlayShape;
}

export const Popover = forwardRef<HTMLElement, PopoverProps>(function Popover(
  { className, offset = 6, shape = "popover", ...props },
  ref,
) {
  const surface = useSurfaceAttributes();
  return (
    <RACPopover
      ref={ref}
      offset={offset}
      {...surface}
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(overlaySurface, overlayShape[shape], popMotion, "max-h-[min(var(--visual-viewport-height),480px)] overflow-auto", cn),
      )}
    />
  );
});
