"use client";
/**
 * Button — RAC Button with ATELIER variants, density-aware sizes, icon slots and a real pending state.
 * `isPending`: keeps focus, blocks presses, keeps the button's width (label stays in layout, hidden) and
 * announces progress to screen readers via RAC. Use it only while a real request is in flight.
 */
import { Button as RACButton, composeRenderProps, type ButtonProps as RACButtonProps } from "react-aria-components";
import { forwardRef, type ReactNode } from "react";
import { buttonStyles, type ButtonSize, type ButtonVariant } from "./button-styles";
import { cx } from "./cx";
import { Spinner } from "./spinner";

export type { ButtonSize, ButtonVariant } from "./button-styles";

export interface ButtonProps extends Omit<RACButtonProps, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon (e.g. <Icon name="approve" />). */
  icon?: ReactNode;
  /** Trailing icon (e.g. a chevron for a menu button). */
  iconEnd?: ReactNode;
  /** Render only the icon in a square footprint. Requires `aria-label` (prefer IconButton). */
  iconOnly?: boolean;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon, iconEnd, iconOnly = false, children, className, ...props },
  ref,
) {
  return (
    <RACButton
      ref={ref}
      {...props}
      className={composeRenderProps(className, (cn) => buttonStyles({ variant, size, iconOnly, className: cn }))}
    >
      {({ isPending }) => (
        <>
          <span className={cx("inline-flex items-center gap-[inherit]", isPending && "invisible")}>
            {icon ? <span className="inline-flex shrink-0 items-center">{icon}</span> : null}
            {children != null && !iconOnly ? <span className="truncate">{children}</span> : null}
            {iconOnly && !icon ? children : null}
            {iconEnd ? <span className="-mr-0.5 inline-flex shrink-0 items-center opacity-70">{iconEnd}</span> : null}
          </span>
          {isPending ? (
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner size={size === "lg" ? 16 : 14} />
            </span>
          ) : null}
        </>
      )}
    </RACButton>
  );
});
