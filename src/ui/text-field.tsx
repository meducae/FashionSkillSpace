"use client";
/**
 * TextField · TextArea · SearchField.
 * TextArea grows with its content where the browser supports `field-sizing: content` (min/max rows apply).
 */
import { useTranslations } from "next-intl";
import {
  Button,
  Group,
  Input,
  SearchField as RACSearchField,
  TextArea as RACTextArea,
  TextField as RACTextField,
  type SearchFieldProps as RACSearchFieldProps,
  type TextFieldProps as RACTextFieldProps,
  type ValidationResult,
} from "react-aria-components";
import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";
import { Description, FieldError, Label, fieldLayout, fieldShell, inputBare, inputText, type FieldSize, type LabelPosition } from "./field";
import { Glyph } from "./glyphs";

interface FieldBaseProps {
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
  labelPosition?: LabelPosition;
  size?: FieldSize;
  placeholder?: string;
  className?: string;
}

export interface TextFieldProps extends Omit<RACTextFieldProps, "className" | "children">, FieldBaseProps {
  /** Leading adornment inside the box (an icon or a unit). */
  prefix?: ReactNode;
  /** Trailing adornment inside the box. */
  suffix?: ReactNode;
}

export function TextField({
  label,
  description,
  errorMessage,
  labelPosition = "top",
  size = "md",
  placeholder,
  prefix,
  suffix,
  className,
  ...props
}: TextFieldProps) {
  return (
    <RACTextField {...props} className={fieldLayout(labelPosition, className)}>
      {label ? <Label>{label}</Label> : labelPosition === "side" ? <span aria-hidden /> : null}
      {prefix || suffix ? (
        <Group className={cx(fieldShell(size, "focus-within"), "flex items-center gap-2 px-(--ui-px-sm)")}>
          {prefix ? <span className="flex shrink-0 items-center text-ink-3">{prefix}</span> : null}
          <Input placeholder={placeholder} className={cx(inputText, inputBare, "h-full flex-1")} />
          {suffix ? <span className="flex shrink-0 items-center text-ink-3">{suffix}</span> : null}
        </Group>
      ) : (
        <Input placeholder={placeholder} className={cx(fieldShell(size), inputText, "px-(--ui-px-sm)")} />
      )}
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </RACTextField>
  );
}

export interface TextAreaProps extends Omit<RACTextFieldProps, "className" | "children">, Omit<FieldBaseProps, "size"> {
  /** Minimum visible rows (default 3). */
  rows?: number;
  /** Maximum rows before scrolling (default 12). */
  maxRows?: number;
}

export function TextArea({
  label,
  description,
  errorMessage,
  labelPosition = "top",
  placeholder,
  rows = 3,
  maxRows = 12,
  className,
  ...props
}: TextAreaProps) {
  const style = {
    "--rows": rows,
    "--max-rows": maxRows,
  } as CSSProperties;
  return (
    <RACTextField {...props} className={fieldLayout(labelPosition, className)}>
      {label ? (
        <Label className={labelPosition === "side" ? "self-start pt-1.5" : undefined}>{label}</Label>
      ) : labelPosition === "side" ? (
        <span aria-hidden />
      ) : null}
      <RACTextArea
        rows={rows}
        placeholder={placeholder}
        style={style}
        className={cx(
          fieldShell("auto"),
          inputText,
          "resize-y px-(--ui-px-sm) py-2 leading-normal [field-sizing:content]",
          "min-h-[calc(var(--rows)*1.5em+0.75rem)] max-h-[calc(var(--max-rows)*1.5em+0.75rem)]",
        )}
      />
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </RACTextField>
  );
}

export interface SearchFieldProps extends Omit<RACSearchFieldProps, "className" | "children">, FieldBaseProps {}

export function SearchField({
  label,
  description,
  errorMessage,
  labelPosition = "top",
  size = "md",
  placeholder,
  className,
  ...props
}: SearchFieldProps) {
  const t = useTranslations("ui.search");
  return (
    <RACSearchField
      aria-label={label ? undefined : t("placeholder")}
      {...props}
      className={fieldLayout(labelPosition, cx("group/search", className))}
    >
      {label ? <Label>{label}</Label> : labelPosition === "side" ? <span aria-hidden /> : null}
      <Group className={cx(fieldShell(size, "focus-within", "search"), "flex items-center gap-2 pr-1.5 pl-(--ui-px-sm)")}>
        <Glyph name="search" className="size-4 shrink-0 text-ink-3" />
        <Input
          placeholder={placeholder ?? t("placeholder")}
          className={cx(inputText, inputBare, "h-full flex-1 [&::-webkit-search-cancel-button]:hidden")}
        />
        <Button
          aria-label={t("clear")}
          className={cx(
            "flex size-6 shrink-0 cursor-default items-center justify-center rounded-pill text-ink-3 pointer-coarse:size-11",
            "transition-colors duration-(--a-dur-1) data-hovered:bg-(color:--ui-wash) data-hovered:text-ink",
            "group-data-empty/search:invisible",
          )}
        >
          <Glyph name="close" className="size-3" />
        </Button>
      </Group>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </RACSearchField>
  );
}
