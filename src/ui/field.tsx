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

/**
 * The soft filled field (brief §06/§07): a tonal fill and a soft inner ring at rest; on hover the fill deepens and
 * the ring strengthens; on focus the fill lifts and a 2px chalk-blue ring with a soft halo fades in (180 ms).
 * Precedence: focus > invalid > hover > rest. `focus` picks the data attribute that carries focus
 * (`focused` on an Input/Button, `focus-within` on a Group).
 */
// Spelled out per focus mode: Tailwind only generates classes it finds as complete strings in the source.
const SHELL_STATES = {
  focused:
    "data-hovered:not-data-focused:bg-(color:--ui-field-bg-hover) " +
    "data-hovered:not-data-focused:not-data-invalid:shadow-[inset_0_0_0_1px_var(--ui-field-ring-hover)] " +
    "data-invalid:not-data-focused:shadow-[inset_0_0_0_1.5px_var(--a-danger)] " +
    "data-focused:bg-(color:--ui-field-bg-focus) " +
    "data-focused:shadow-[inset_0_0_0_2px_var(--a-focus),0_0_0_4px_color-mix(in_srgb,var(--a-focus)_18%,transparent)] " +
    "data-invalid:data-focused:shadow-[inset_0_0_0_2px_var(--a-danger),0_0_0_4px_color-mix(in_srgb,var(--a-danger)_16%,transparent)]",
  "focus-within":
    "data-hovered:not-data-focus-within:bg-(color:--ui-field-bg-hover) " +
    "data-hovered:not-data-focus-within:not-data-invalid:shadow-[inset_0_0_0_1px_var(--ui-field-ring-hover)] " +
    "data-invalid:not-data-focus-within:shadow-[inset_0_0_0_1.5px_var(--a-danger)] " +
    "data-focus-within:bg-(color:--ui-field-bg-focus) " +
    "data-focus-within:shadow-[inset_0_0_0_2px_var(--a-focus),0_0_0_4px_color-mix(in_srgb,var(--a-focus)_18%,transparent)] " +
    "data-invalid:data-focus-within:shadow-[inset_0_0_0_2px_var(--a-danger),0_0_0_4px_color-mix(in_srgb,var(--a-danger)_16%,transparent)]",
} as const;

const SHELL_SHAPE = {
  field: "rounded-(--ui-r-field)",
  control: "rounded-(--ui-r-control)",
  search: "rounded-(--ui-r-search)",
  composer: "rounded-(--ui-r-composer)",
} as const;

export function fieldShell(
  size: ShellSize = "md",
  focus: "focused" | "focus-within" = "focused",
  shape: keyof typeof SHELL_SHAPE = "field",
) {
  return cx(
    "w-full min-w-0 bg-(color:--ui-field-bg) text-ink outline-hidden",
    SHELL_SHAPE[shape],
    "shadow-[inset_0_0_0_1px_var(--ui-field-ring)]",
    "transition-[background-color,box-shadow] duration-(--a-dur-2) ease-atelier-out",
    SHELL_STATES[focus],
    "data-disabled:opacity-50",
    SHELL_SIZE[size],
  );
}

/** Text styling for inputs. Add `inputBare` when the input sits inside a Group that draws the box. */
export const inputText =
  "ui-input min-w-0 font-text text-ink outline-hidden placeholder:text-ink-3 placeholder:opacity-100 disabled:cursor-default";

/** An input with no box of its own (inside a fieldShell Group). */
export const inputBare = "bg-transparent";
