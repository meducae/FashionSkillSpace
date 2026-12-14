"use client";
/**
 * Checkbox · CheckboxGroup · Switch · RadioGroup · Radio.
 * Switch = an immediate setting (show grid, auto-rotate). Checkbox = a choice submitted later or a multi-select.
 */
import {
  Checkbox as RACCheckbox,
  CheckboxGroup as RACCheckboxGroup,
  Radio as RACRadio,
  RadioGroup as RACRadioGroup,
  Switch as RACSwitch,
  composeRenderProps,
  type CheckboxGroupProps as RACCheckboxGroupProps,
  type CheckboxProps as RACCheckboxProps,
  type RadioGroupProps as RACRadioGroupProps,
  type RadioProps,
  type SwitchProps as RACSwitchProps,
  type ValidationResult,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Description, FieldError, Label } from "./field";
import { Glyph } from "./glyphs";

const choiceRoot =
  "group/choice flex cursor-default items-center gap-2 font-text text-(length:--ui-fs-md) text-ink data-disabled:opacity-40 pointer-coarse:min-h-11";

const focusRing =
  "group-data-focus-visible/choice:outline-2 group-data-focus-visible/choice:outline-solid group-data-focus-visible/choice:outline-offset-2 group-data-focus-visible/choice:outline-focus";

export interface CheckboxProps extends Omit<RACCheckboxProps, "children"> {
  children?: ReactNode;
}

export function Checkbox({ children, className, ...props }: CheckboxProps) {
  return (
    <RACCheckbox {...props} className={composeRenderProps(className, (cn) => cx(choiceRoot, cn))}>
      {({ isSelected, isIndeterminate }) => (
        <>
          <span
            className={cx(
              "flex size-(--ui-check) shrink-0 items-center justify-center rounded-(--ui-r-check) border transition-colors duration-(--a-dur-1) ease-atelier-out",
              isSelected || isIndeterminate
                ? "border-ink bg-ink text-ink-inverse"
                : "border-line-strong bg-(color:--ui-field-bg) text-transparent group-data-hovered/choice:border-ink-3",
              "group-data-invalid/choice:border-danger",
              focusRing,
            )}
          >
            <Glyph name={isIndeterminate ? "minus" : "check"} className="size-[calc(var(--ui-check)-4px)]" />
          </span>
          {children != null ? <span className="min-w-0">{children}</span> : null}
        </>
      )}
    </RACCheckbox>
  );
}

interface GroupBase {
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
  children: ReactNode;
  className?: string;
}

export interface CheckboxGroupProps extends Omit<RACCheckboxGroupProps, "children" | "className">, GroupBase {}

export function CheckboxGroup({ label, description, errorMessage, children, className, ...props }: CheckboxGroupProps) {
  return (
    <RACCheckboxGroup {...props} className={cx("flex flex-col gap-2 font-text", className)}>
      {label ? <Label>{label}</Label> : null}
      <div className="flex flex-col gap-1.5">{children}</div>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </RACCheckboxGroup>
  );
}

export interface SwitchProps extends Omit<RACSwitchProps, "children"> {
  children?: ReactNode;
  /** Put the label before the track (settings rows) instead of after it. */
  labelFirst?: boolean;
}

export function Switch({ children, labelFirst = false, className, ...props }: SwitchProps) {
  return (
    <RACSwitch
      {...props}
      className={composeRenderProps(className, (cn) => cx(choiceRoot, labelFirst && "flex-row-reverse justify-between", cn))}
    >
      <span
        className={cx(
          "relative inline-flex h-(--ui-check) w-[calc(var(--ui-check)*1.75)] shrink-0 items-center rounded-pill border transition-colors duration-(--a-dur-1) ease-atelier-out",
          "border-line-strong bg-(color:--ui-tone-2) group-data-hovered/choice:border-ink-3",
          "group-data-selected/choice:border-ink group-data-selected/choice:bg-ink",
          focusRing,
        )}
      >
        <span
          className={cx(
            "absolute left-0.5 size-[calc(var(--ui-check)-6px)] rounded-pill bg-(color:--ui-knob) shadow-[var(--ui-shadow-raise)] transition-[translate,background-color] duration-(--a-dur-2) ease-atelier-out",
            "group-data-selected/choice:translate-x-[calc(var(--ui-check)*0.75)] group-data-selected/choice:bg-ink-inverse",
          )}
        />
      </span>
      {children != null ? (
        <span className={cx("min-w-0", labelFirst && "truncate text-(length:--ui-label-fs) font-medium text-ink-2")}>{children}</span>
      ) : null}
    </RACSwitch>
  );
}

export interface RadioGroupProps extends Omit<RACRadioGroupProps, "children" | "className">, GroupBase {}

export function RadioGroup({ label, description, errorMessage, children, className, ...props }: RadioGroupProps) {
  return (
    <RACRadioGroup {...props} className={cx("group/radios flex flex-col gap-2 font-text", className)}>
      {label ? <Label>{label}</Label> : null}
      <div className="flex gap-x-4 gap-y-1.5 group-data-[orientation=vertical]/radios:flex-col">{children}</div>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </RACRadioGroup>
  );
}

export function Radio({ children, className, ...props }: RadioProps & { children?: ReactNode }) {
  return (
    <RACRadio {...props} className={composeRenderProps(className, (cn) => cx(choiceRoot, cn))}>
      <span
        className={cx(
          "flex size-(--ui-check) shrink-0 items-center justify-center rounded-pill border transition-colors duration-(--a-dur-1)",
          "border-line-strong bg-(color:--ui-field-bg) group-data-hovered/choice:border-ink-3",
          "group-data-selected/choice:border-ink group-data-invalid/choice:border-danger",
          focusRing,
        )}
      >
        <span className="size-[calc(var(--ui-check)/2-1px)] scale-0 rounded-pill bg-ink transition-transform duration-(--a-dur-1) ease-atelier-out group-data-selected/choice:scale-100" />
      </span>
      {children != null ? <span className="min-w-0">{children}</span> : null}
    </RACRadio>
  );
}
