"use client";
/**
 * Select (closed list, single choice) and ComboBox (type to filter).
 * Options: <SelectItem> / <ComboBoxItem> (ListBoxItem with icon/description), sections via <ListBoxSection>.
 */
import { useTranslations } from "next-intl";
import {
  Button,
  ComboBox as RACComboBox,
  Group,
  Input,
  Select as RACSelect,
  SelectValue,
  type ComboBoxProps as RACComboBoxProps,
  type ListBoxProps,
  type SelectProps as RACSelectProps,
  type ValidationResult,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Description, FieldError, Label, fieldLayout, fieldShell, inputBare, inputText, type FieldSize, type LabelPosition } from "./field";
import { Glyph } from "./glyphs";
import { ListBox, ListBoxItem } from "./list-box";
import { Popover } from "./popover";

interface PickerBase<T> {
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
  labelPosition?: LabelPosition;
  size?: FieldSize;
  items?: Iterable<T>;
  children: ListBoxProps<T>["children"];
  className?: string;
}

export interface SelectProps<T extends object>
  extends Omit<RACSelectProps<T>, "children" | "className" | "items">,
    PickerBase<T> {}

export function Select<T extends object>({
  label,
  description,
  errorMessage,
  labelPosition = "top",
  size = "md",
  items,
  children,
  placeholder,
  className,
  ...props
}: SelectProps<T>) {
  const t = useTranslations("ui.select");
  return (
    <RACSelect {...props} placeholder={placeholder ?? t("placeholder")} className={fieldLayout(labelPosition, className)}>
      {label ? <Label>{label}</Label> : labelPosition === "side" ? <span aria-hidden /> : null}
      <Button
        className={cx(
          fieldShell(size),
          "flex cursor-default items-center gap-2 pr-(--ui-px-sm) pl-(--ui-px-sm) text-left",
          "data-pressed:bg-(color:--ui-wash) data-focus-visible:border-focus data-focus-visible:ring-1 data-focus-visible:ring-focus",
          "data-focus-visible:outline-hidden",
        )}
      >
        <SelectValue className="min-w-0 flex-1 truncate data-placeholder:text-ink-3">
          {({ selectedText, isPlaceholder, defaultChildren }) => (isPlaceholder ? defaultChildren : selectedText)}
        </SelectValue>
        <Glyph name="chevron-down" className="size-3.5 shrink-0 text-ink-3" />
      </Button>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
      <Popover shape="menu" className="min-w-(--trigger-width)">
        <ListBox items={items}>{children}</ListBox>
      </Popover>
    </RACSelect>
  );
}

export const SelectItem = ListBoxItem;

export interface ComboBoxProps<T extends object>
  extends Omit<RACComboBoxProps<T>, "children" | "className" | "items">,
    PickerBase<T> {
  placeholder?: string;
}

export function ComboBox<T extends object>({
  label,
  description,
  errorMessage,
  labelPosition = "top",
  size = "md",
  items,
  children,
  placeholder,
  className,
  ...props
}: ComboBoxProps<T>) {
  const t = useTranslations("ui.select");
  return (
    <RACComboBox {...props} className={fieldLayout(labelPosition, className)}>
      {label ? <Label>{label}</Label> : labelPosition === "side" ? <span aria-hidden /> : null}
      <Group className={cx(fieldShell(size, "focus-within"), "flex items-center")}>
        <Input placeholder={placeholder} className={cx(inputText, inputBare, "h-full flex-1 pl-(--ui-px-sm)")} />
        <Button
          aria-label={t("showOptions")}
          className="flex h-full w-(--ui-h-sm) shrink-0 cursor-default items-center justify-center text-ink-3 transition-colors duration-(--a-dur-1) data-hovered:text-ink"
        >
          <Glyph name="chevron-down" className="size-3.5" />
        </Button>
      </Group>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
      <Popover shape="menu" className="min-w-(--trigger-width)">
        <ListBox
          items={items}
          renderEmptyState={() => (
            <p className="m-0 px-(--ui-row-px) py-2 text-(length:--ui-row-fs) text-ink-3">{t("noResults")}</p>
          )}
        >
          {children}
        </ListBox>
      </Popover>
    </RACComboBox>
  );
}

export const ComboBoxItem = ListBoxItem;
