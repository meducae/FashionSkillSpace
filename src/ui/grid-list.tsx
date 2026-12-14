"use client";
/**
 * GridList — selectable collections: fabric/asset grids (layout="grid") or rich lists (layout="stack").
 * Grid columns: set `columns` (min tile width in px) — tiles reflow responsively. Arrow keys move in 2D.
 *   <GridList aria-label="Fabrics" layout="grid" selectionMode="single" items={fabrics}>
 *     {(f) => <GridListItem id={f.id} textValue={f.name}>…thumbnail + caption…</GridListItem>}
 *   </GridList>
 */
import {
  GridList as RACGridList,
  GridListItem as RACGridListItem,
  composeRenderProps,
  type GridListItemProps,
  type GridListProps as RACGridListProps,
} from "react-aria-components";
import type { CSSProperties } from "react";
import { cx } from "./cx";
import { Checkbox } from "./choice";

export interface GridListProps<T> extends RACGridListProps<T> {
  /** Minimum tile width for layout="grid" (px). */
  columns?: number;
}

export function GridList<T extends object>({ className, columns = 120, style, ...props }: GridListProps<T>) {
  const grid = props.layout === "grid";
  return (
    <RACGridList
      {...props}
      style={composeRenderProps(style, (s) => ({ ...(s as CSSProperties), "--ui-tile": `${columns}px` }) as CSSProperties)}
      className={composeRenderProps(className, (cn) =>
        cx(
          "font-text outline-hidden",
          // min-w-0: an auto-fill grid with a max width would otherwise report that many columns as its min-content
          // width and overflow narrow flex parents (phones).
          grid ? "grid min-w-0 grid-cols-[repeat(auto-fill,minmax(var(--ui-tile),1fr))] gap-2" : "flex flex-col",
          "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-2 data-focus-visible:outline-focus",
          cn,
        ),
      )}
    />
  );
}

export interface GridListItemSoftProps<T> extends GridListItemProps<T> {
  /**
   * How selection is shown: `ring` (default) draws a chalk-blue ring around the whole item; `content` leaves it to
   * the content (e.g. MaterialTile rings its thumbnail via the `group/tile` data-selected state).
   */
  indicator?: "ring" | "content";
}

export function GridListItem<T extends object>({ className, children, indicator = "ring", ...props }: GridListItemSoftProps<T>) {
  return (
    <RACGridListItem
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(
          "group/tile relative cursor-default rounded-(--ui-r-media) text-(length:--ui-fs-sm) text-ink outline-hidden select-none",
          "transition-[background-color,box-shadow] duration-(--a-dur-1) ease-atelier-out",
          "in-data-[layout=stack]:flex in-data-[layout=stack]:min-h-(--ui-row-h) in-data-[layout=stack]:items-center in-data-[layout=stack]:gap-2 in-data-[layout=stack]:rounded-(--ui-r-row) in-data-[layout=stack]:px-(--ui-row-px)",
          "data-hovered:bg-(color:--ui-tone-1)",
          // Selection in chalk blue (design-system: focus = selection), drawn outside so thumbnails stay whole.
          indicator === "ring" &&
            "data-selected:shadow-[0_0_0_2px_var(--a-selection)] in-data-[layout=stack]:data-selected:bg-(color:--ui-tone-2) in-data-[layout=stack]:data-selected:shadow-none",
          indicator === "content" && "data-hovered:bg-transparent",
          "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-1 data-focus-visible:outline-focus",
          "data-disabled:opacity-40",
          cn,
        ),
      )}
    >
      {composeRenderProps(children, (c, { selectionMode, selectionBehavior }) => (
        <>
          {selectionMode === "multiple" && selectionBehavior === "toggle" ? (
            <span className="absolute top-1.5 left-1.5 z-10 in-data-[layout=stack]:static">
              <Checkbox slot="selection" />
            </span>
          ) : null}
          {c}
        </>
      ))}
    </RACGridListItem>
  );
}
