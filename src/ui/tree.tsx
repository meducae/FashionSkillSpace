"use client";
/**
 * Tree — hierarchical parts/layers (garment → panels → trims). Arrow keys move/expand, Space/Enter select.
 *   <Tree aria-label="Parts" selectionMode="single" items={parts}>
 *     {(p) => <TreeItem id={p.id} title={p.name} icon={…} actions={…}>{p.children && <Collection items={p.children}>…</Collection>}</TreeItem>}
 *   </Tree>
 * `actions` (e.g. a visibility ToggleButton) sit at the row end and stay keyboard reachable.
 */
import { useTranslations } from "next-intl";
import {
  Button,
  Tree as RACTree,
  TreeItem as RACTreeItem,
  TreeItemContent,
  composeRenderProps,
  type TreeItemProps as RACTreeItemProps,
  type TreeProps as RACTreeProps,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";

export function Tree<T extends object>({ className, ...props }: RACTreeProps<T>) {
  return (
    <RACTree
      {...props}
      className={composeRenderProps(className, (cn) => cx("flex flex-col gap-px p-1.5 font-text outline-hidden", cn))}
    />
  );
}

export interface TreeItemProps<T> extends Omit<RACTreeItemProps<T>, "children" | "textValue"> {
  title: ReactNode;
  textValue?: string;
  icon?: ReactNode;
  /** Secondary info at the row end (a count, a colour swatch). */
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}

export function TreeItem<T extends object>({ title, textValue, icon, meta, actions, children, className, ...props }: TreeItemProps<T>) {
  const t = useTranslations("ui.tree");
  return (
    <RACTreeItem
      textValue={textValue ?? (typeof title === "string" ? title : "")}
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(
          "group/row relative flex min-h-(--ui-row-h) cursor-default items-center rounded-(--ui-r-row) pr-(--ui-row-px) outline-hidden select-none",
          "transition-colors duration-(--a-dur-1) ease-atelier-out",
          "text-(length:--ui-row-fs) text-ink-2",
          "data-hovered:bg-(color:--ui-tone-1) data-hovered:text-ink",
          "data-selected:bg-(color:--ui-tone-3) data-selected:text-ink",
          "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:-outline-offset-2 data-focus-visible:outline-focus",
          "data-disabled:opacity-40",
          cn,
        ),
      )}
    >
      <TreeItemContent>
        {({ hasChildItems, isExpanded, level }) => (
          <div className="flex min-w-0 flex-1 items-center gap-1.5" style={{ paddingInlineStart: `${(level - 1) * 14 + 4}px` }}>
            {hasChildItems ? (
              <Button
                slot="chevron"
                aria-label={isExpanded ? t("collapse") : t("expand")}
                className="flex size-4 shrink-0 cursor-default items-center justify-center rounded-mark text-ink-3 data-hovered:text-ink pointer-coarse:-m-2 pointer-coarse:size-8"
              >
                <Glyph
                  name="chevron-right"
                  className={cx("size-3 transition-transform duration-(--a-dur-2) ease-atelier-out", isExpanded && "rotate-90")}
                />
              </Button>
            ) : (
              <span className="size-4 shrink-0" />
            )}
            {icon ? <span className="flex shrink-0 items-center text-ink-3 group-data-selected/row:text-ink-2">{icon}</span> : null}
            <span className="min-w-0 flex-1 truncate">{title}</span>
            {meta ? <span className="shrink-0 text-(length:--ui-label-fs) text-ink-3 tabular-nums">{meta}</span> : null}
            {actions ? (
              <span className="flex shrink-0 items-center gap-0.5 text-ink-3">
                {actions}
              </span>
            ) : null}
          </div>
        )}
      </TreeItemContent>
      {children}
    </RACTreeItem>
  );
}
