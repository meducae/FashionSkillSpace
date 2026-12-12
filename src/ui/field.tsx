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
  composeRenderProps,
  type FieldErrorProps,
  type LabelProps,
  type TextProps,
} from "react-aria-components";
import { forwardRef } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";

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

/** Shown only when the field is invalid: an error mark + the message (never colour alone). */
export function FieldError({ className, children, ...props }: FieldErrorProps) {
  return (
    <RACFieldError
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx("flex items-start gap-1 font-text text-(length:--ui-help-fs) leading-snug text-danger", cn),
      )}
    >
      {(validation) => {
        const content =
          typeof children === "function" ? children(validation) : (children ?? validation.validationErrors.join(" "));
        if (content == null || content === "") return null;
        return (
          <>
            <Glyph name="error" size={12} className="mt-[0.15em] shrink-0" />
            <span className="min-w-0">{content}</span>
          </>
        );
      }}
    </RACFieldError>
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
    "w-full min-w-0 rounded-(--ui-field-radius) border bg-(color:--ui-field-bg) text-ink outline-hidden",
    "border-(color:--ui-field-border) border-b-(color:--ui-field-rule) transition-[border-color,box-shadow,background-color] duration-(--a-dur-1) ease-atelier-out",
    "data-hovered:border-(color:--ui-field-border-hover)",
    focus === "focused"
      ? "data-focused:border-focus data-focused:ring-1 data-focused:ring-focus"
      : "data-focus-within:border-focus data-focus-within:ring-1 data-focus-within:ring-focus",
    "data-invalid:border-danger data-invalid:data-focused:ring-danger data-invalid:data-focus-within:ring-danger",
    "data-disabled:opacity-50",
    SHELL_SIZE[size],
  );
}

/** Text styling for inputs. Add `inputBare` when the input sits inside a Group that draws the box. */
export const inputText =
  "min-w-0 font-text text-ink outline-hidden placeholder:text-ink-3 placeholder:opacity-100 disabled:cursor-default";

/** An input with no box of its own (inside a fieldShell Group). */
export const inputBare = "bg-transparent";
