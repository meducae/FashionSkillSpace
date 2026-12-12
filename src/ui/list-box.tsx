"use client";
/**
 * ListBox — selectable options (standalone, or inside Select / ComboBox popovers).
 * Rows follow density (--ui-row-h); selected rows carry a check, focused rows a quiet wash.
 */
import {
  Collection,
  Header,
  ListBox as RACListBox,
  ListBoxItem as RACListBoxItem,
  ListBoxSection as RACListBoxSection,
  composeRenderProps,
  type ListBoxItemProps as RACListBoxItemProps,
  type ListBoxProps as RACListBoxProps,
  type ListBoxSectionProps,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";

export function ListBox<T extends object>({ className, ...props }: RACListBoxProps<T>) {
  return (
    <RACListBox
      {...props}
      className={composeRenderProps(className, (cn) => cx("flex flex-col p-1.5 font-text outline-hidden", cn))}
    />
  );
}

export interface ListBoxItemProps<T> extends Omit<RACListBoxItemProps<T>, "children"> {
  /** Leading visual: an icon, a colour swatch, an avatar. */
  icon?: ReactNode;
  /** Secondary line (e.g. a fabric composition). */
  description?: ReactNode;
  children: ReactNode;
}

export const listRow = cx(
  "relative flex min-h-(--ui-row-h) cursor-default select-none items-center gap-2 rounded-(--ui-r-row) px-(--ui-row-px) outline-hidden",
  "transition-colors duration-(--a-dur-1) ease-atelier-out",
  "text-(length:--ui-row-fs) text-ink",
  "data-focused:bg-(color:--ui-wash) data-pressed:bg-(color:--ui-wash-strong) data-disabled:opacity-40",
  "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-focus",
);

export function ListBoxItem<T extends object>({ icon, description, children, className, textValue, ...props }: ListBoxItemProps<T>) {
  return (
    <RACListBoxItem
      textValue={textValue ?? (typeof children === "string" ? children : undefined)}
      {...props}
      className={composeRenderProps(className, (cn) => cx(listRow, description ? "py-1.5" : undefined, cn))}
    >
      {({ isSelected, selectionMode }) => (
        <>
          {icon ? <span className="flex shrink-0 items-center text-ink-2">{icon}</span> : null}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{children}</span>
            {description ? <span className="truncate text-(length:--ui-label-fs) text-ink-3">{description}</span> : null}
          </span>
          {selectionMode !== "none" ? (
            <Glyph name="check" className={cx("size-3.5 shrink-0", isSelected ? "text-ink" : "invisible")} />
          ) : null}
        </>
      )}
    </RACListBoxItem>
  );
}

export function ListBoxSection<T extends object>({
  title,
  children,
  className,
  ...props
}: ListBoxSectionProps<T> & { title?: ReactNode }) {
  return (
    <RACListBoxSection {...props} className={cx("flex flex-col not-first:mt-1.5 not-first:pt-1.5 not-first:shadow-[inset_0_1px_0_var(--ui-tone-2)]", className)}>
      {title ? (
        <Header className="px-(--ui-row-px) pt-1 pb-0.5 text-(length:--ui-label-fs) font-medium text-ink-3">{title}</Header>
      ) : null}
      {typeof children === "function" ? <Collection items={props.items}>{children}</Collection> : children}
    </RACListBoxSection>
  );
}
