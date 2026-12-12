"use client";
/**
 * Editorial form fields for the auth pages: a label set like a caption, a ruled line to write on.
 * Behaviour and accessibility from react-aria-components (labels, descriptions, error association).
 */
import type { ReactNode } from "react";
import {
  FieldError,
  Input,
  Label,
  Radio,
  RadioGroup,
  Text,
  TextField,
  type RadioGroupProps,
  type TextFieldProps,
} from "react-aria-components";
import { cx } from "@/features/shell/editorial";

const labelClass = "font-mono text-label text-ink-2 uppercase";
const errorClass = "text-ui-md text-danger";

export function RuledTextField({
  label,
  hint,
  className,
  inputClassName,
  autoCapitalize,
  ...props
}: Omit<TextFieldProps, "className"> & {
  label: string;
  hint?: ReactNode;
  className?: string;
  inputClassName?: string;
  autoCapitalize?: "off" | "none" | "on" | "sentences" | "words" | "characters";
}) {
  return (
    <TextField {...props} className={cx("group flex flex-col gap-1.5", className)}>
      <Label className={labelClass}>{label}</Label>
      <Input
        autoCapitalize={autoCapitalize}
        className={cx(
          "h-12 w-full rounded-none border-0 border-b border-line-strong bg-transparent px-0 text-body-md text-ink",
          "transition-colors duration-[var(--a-dur-1)] ease-atelier-out placeholder:text-ink-3",
          "hover:border-ink-2 focus:border-ink focus:outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-focus",
          "group-data-invalid:border-danger",
          inputClassName,
        )}
      />
      {hint ? (
        <Text slot="description" className="text-ui-md text-ink-3">
          {hint}
        </Text>
      ) : null}
      <FieldError className={errorClass} />
    </TextField>
  );
}

export interface ChoiceOption {
  value: string;
  label: string;
  description?: string;
}

/** Single choice rendered as a ruled list (used for the primary discipline). */
export function RuledRadioList({
  label,
  hint,
  options,
  className,
  ...props
}: Omit<RadioGroupProps, "className" | "children"> & {
  label: string;
  hint?: string;
  options: ChoiceOption[];
  className?: string;
}) {
  return (
    <RadioGroup {...props} className={cx("group flex flex-col gap-2", className)}>
      <Label className={labelClass}>{label}</Label>
      {hint ? (
        <Text slot="description" className="text-ui-md text-ink-3">
          {hint}
        </Text>
      ) : null}
      <div className="mt-1 grid grid-cols-1 border-t border-line sm:grid-cols-2 sm:gap-x-6">
        {options.map((option) => (
          <Radio
            key={option.value}
            value={option.value}
            className={cx(
              "group/radio flex cursor-pointer items-start gap-3 border-b border-line py-3 outline-none",
              "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-focus",
            )}
          >
            <span
              aria-hidden="true"
              className="mt-[5px] flex size-3.5 shrink-0 items-center justify-center rounded-pill border border-line-strong transition-colors group-data-hovered/radio:border-ink group-data-selected/radio:border-ink"
            >
              <span className="size-1.5 rounded-pill bg-ink opacity-0 transition-opacity group-data-selected/radio:opacity-100" />
            </span>
            <span className="flex flex-col">
              <span className="text-body-sm text-ink">{option.label}</span>
              {option.description ? (
                <span className="text-ui-md text-ink-3">{option.description}</span>
              ) : null}
            </span>
          </Radio>
        ))}
      </div>
      <FieldError className={errorClass} />
    </RadioGroup>
  );
}
