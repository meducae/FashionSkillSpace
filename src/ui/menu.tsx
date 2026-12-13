"use client";
/**
 * Menu — actions in a popover, with an icon column, a shortcut column and submenus.
 *   <MenuTrigger>
 *     <IconButton label="More actions" icon={…} />
 *     <Menu onAction={…}>
 *       <MenuItem id="duplicate" icon={…} shortcut="mod+d">Duplicate</MenuItem>
 *       <MenuSeparator />
 *       <SubmenuTrigger><MenuItem>Export</MenuItem><Menu>…</Menu></SubmenuTrigger>
 *     </Menu>
 *   </MenuTrigger>
 * `Menu` brings its own Popover (also for submenus). Shortcuts shown here are labels only — bind them in the
 * feature with matchShortcut() so they really work.
 */
import {
  Collection,
  Header,
  Menu as RACMenu,
  MenuItem as RACMenuItem,
  MenuSection as RACMenuSection,
  MenuTrigger as RACMenuTrigger,
  SubmenuTrigger as RACSubmenuTrigger,
  composeRenderProps,
  type MenuItemProps as RACMenuItemProps,
  type MenuProps as RACMenuProps,
  type MenuSectionProps,
  type MenuTriggerProps,
  type Placement,
  type SubmenuTriggerProps,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";
import { Kbd } from "./kbd";
import { listRow } from "./list-box";
import { Popover } from "./popover";
import { Separator } from "./separator";

export function MenuTrigger(props: MenuTriggerProps) {
  return <RACMenuTrigger {...props} />;
}

export function SubmenuTrigger(props: SubmenuTriggerProps) {
  return <RACSubmenuTrigger delay={120} {...props} />;
}

export interface MenuProps<T> extends RACMenuProps<T> {
  placement?: Placement;
}

export function Menu<T extends object>({ placement, className, ...props }: MenuProps<T>) {
  return (
    <Popover placement={placement} shape="menu" className="min-w-48">
      <RACMenu
        {...props}
        className={composeRenderProps(className, (cn) => cx("flex flex-col p-1.5 font-text outline-hidden", cn))}
      />
    </Popover>
  );
}

export interface MenuItemProps<T> extends Omit<RACMenuItemProps<T>, "children"> {
  icon?: ReactNode;
  /** "mod+shift+z" notation; shown right-aligned. */
  shortcut?: string;
  /** Destructive action (delete, discard). */
  tone?: "default" | "danger";
  description?: ReactNode;
  children: ReactNode;
}

export function MenuItem<T extends object>({
  icon,
  shortcut,
  tone = "default",
  description,
  children,
  className,
  textValue,
  ...props
}: MenuItemProps<T>) {
  return (
    <RACMenuItem
      textValue={textValue ?? (typeof children === "string" ? children : undefined)}
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(listRow, "data-open:bg-(color:--ui-wash)", tone === "danger" && "text-danger", description ? "py-1.5" : undefined, cn),
      )}
    >
      {({ hasSubmenu, isSelected, selectionMode }) => (
        <>
          {selectionMode !== "none" ? (
            <Glyph name="check" className={cx("size-3.5 shrink-0", isSelected ? "opacity-100" : "opacity-0")} />
          ) : null}
          {icon ? <span className={cx("flex shrink-0 items-center", tone === "danger" ? "text-danger" : "text-ink-2")}>{icon}</span> : null}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{children}</span>
            {description ? <span className="truncate text-(length:--ui-label-fs) text-ink-3">{description}</span> : null}
          </span>
          {shortcut ? <Kbd shortcut={shortcut} className="ml-4 shrink-0 text-(length:--ui-label-fs) text-ink-3" /> : null}
          {hasSubmenu ? <Glyph name="chevron-right" className="-mr-1 size-3.5 shrink-0 text-ink-3" /> : null}
        </>
      )}
    </RACMenuItem>
  );
}

export function MenuSection<T extends object>({
  title,
  children,
  className,
  ...props
}: MenuSectionProps<T> & { title?: ReactNode }) {
  return (
    <RACMenuSection {...props} className={cx("flex flex-col", className)}>
      {title ? (
        <Header className="px-(--ui-row-px) pt-1.5 pb-0.5 text-(length:--ui-label-fs) font-medium text-ink-3">{title}</Header>
      ) : null}
      {typeof children === "function" ? <Collection items={props.items}>{children}</Collection> : children}
    </RACMenuSection>
  );
}

export function MenuSeparator() {
  return <Separator className="my-1" />;
}
