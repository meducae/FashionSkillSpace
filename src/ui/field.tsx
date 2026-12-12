"use client";
/**
 * Field primitives shared by every input — OWNER: atelier-components.
 *   Label, Description, FieldError — RAC slots, styled
 *   fieldLayout(labelPosition)     — "top" (stacked) or "side" (dense inspector: label column + control)
 *   fieldShell(size)               — the input box: hairline box on paper, filled & borderless in the atelier
 */
import {
  FieldError as RACFieldError,
  Label as RACLabel,
  Text,
  type FieldErrorProps,
  type LabelProps,
  type TextProps,
} from "react-aria-components";
import { forwardRef } from "react";
import { cx } from "./cx";

export type FieldSize = "sm" | "md" | "lg";
type ShellSize = FieldSize | "auto";
export type LabelPosition = "top" | "side";

export const Label = forwardRef<HTMLLabelElement, LabelProps>(function Label({ className, ...props }, ref) {
  return (
    <RACLabel
      ref={ref}
      {...props}
      className={cx(
        "min-w-0 cursor-default font-text text-(length:--ui-label-fs) leading-tight font-medium text-ink-2",
        className,
      )}
    />
  );
});

export function Description({ className, ...props }: TextProps) {
  return (
    <Text
      slot="description"
      {...props}
      className={cx("font-text text-(length:--ui-help-fs) leading-snug text-ink-3", className)}
    />
  );
}

export function FieldError({ className, ...props }: FieldErrorProps) {
  return (
    <RACFieldError
      {...props}
      className={cx("font-text text-(length:--ui-help-fs) leading-snug text-danger", typeof className === "string" ? className : undefined)}
    />
  );
}

/**
 * Root layout of a field. In "side" layout the label sits in a fixed column (--ui-label-col, 88px default)
 * and help/error text aligns under the control.
 */
export function fieldLayout(labelPosition: LabelPosition = "top", className?: string) {
  return cx(
    "group/field min-w-0 font-text",
    labelPosition === "side"
      ? "grid grid-cols-[var(--ui-label-col,88px)_minmax(0,1fr)] items-center gap-x-3 gap-y-1 [&>[slot=description]]:col-start-2 [&>[slot=errorMessage]]:col-start-2"
      : "flex flex-col gap-1.5",
    className,
  );
}

const SHELL_SIZE: Record<ShellSize, string> = {
  auto: "text-(length:--ui-fs-md)",
  sm: "h-(--ui-h-sm) text-(length:--ui-fs-sm)",
  md: "h-(--ui-h-md) text-(length:--ui-fs-md)",
  lg: "h-(--ui-h-lg) text-(length:--ui-fs-lg)",
};

/** Shared box styles; `focus` selects which data attribute shows the focus state. */
export function fieldShell(size: ShellSize = "md", focus: "focused" | "focus-within" = "focused") {
  return cx(
    "w-full min-w-0 rounded-xs border bg-(color:--ui-field-bg) text-ink outline-none",
    "border-(color:--ui-field-border) transition-[border-color,box-shadow,background-color] duration-(--a-dur-1) ease-atelier-out",
    "data-hovered:border-(color:--ui-field-border-hover)",
    focus === "focused"
      ? "data-focused:border-focus data-focused:ring-1 data-focused:ring-focus"
      : "data-focus-within:border-focus data-focus-within:ring-1 data-focus-within:ring-focus",
    "data-invalid:border-danger data-invalid:data-focused:ring-danger data-invalid:data-focus-within:ring-danger",
    "data-disabled:opacity-50",
    SHELL_SIZE[size],
  );
}

/** Text inside a field box (inputs). */
export const inputText =
  "min-w-0 bg-transparent font-text text-ink outline-none placeholder:text-ink-3 placeholder:opacity-100 disabled:cursor-default";
