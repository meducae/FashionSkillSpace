"use client";
/**
 * Tabs — switching views of the same object (Inspector · Notes · History), not navigation between pages.
 *   segmented (default) — a soft tonal pill track with a raised thumb that travels between tabs (brief §11)
 *   underline           — a quiet baseline with an ink bar, for editorial pages and vertical tab lists
 * The indicator is measured from the selected tab (see selection-indicator.tsx), so it follows label width
 * changes (e.g. a locale switch) and never sticks mid-animation.
 */
import {
  Tab as RACTab,
  TabList as RACTabList,
  TabListStateContext,
  TabPanel as RACTabPanel,
  Tabs as RACTabs,
  composeRenderProps,
  type TabListProps as RACTabListProps,
  type TabPanelProps,
  type TabProps,
  type TabsProps,
} from "react-aria-components";
import { createContext, useContext } from "react";
import { cx } from "./cx";
import { MeasuredIndicator } from "./selection-indicator";

type TabsVariant = "segmented" | "underline";

const OrientationContext = createContext<"horizontal" | "vertical">("horizontal");
const VariantContext = createContext<TabsVariant>("segmented");

export function Tabs({ className, orientation = "horizontal", ...props }: TabsProps) {
  return (
    <OrientationContext.Provider value={orientation}>
      <RACTabs
        {...props}
        orientation={orientation}
        className={composeRenderProps(className, (cn) =>
          cx("flex min-w-0", orientation === "vertical" ? "flex-row" : "flex-col", cn),
        )}
      />
    </OrientationContext.Provider>
  );
}

export interface TabListProps<T> extends RACTabListProps<T> {
  /** Default `segmented` (horizontal only); vertical lists always use `underline`. */
  variant?: TabsVariant;
}

export function TabList<T extends object>({ className, variant = "segmented", ...props }: TabListProps<T>) {
  const orientation = useContext(OrientationContext);
  const state = useContext(TabListStateContext);
  const vertical = orientation === "vertical";
  const v: TabsVariant = vertical ? "underline" : variant;
  return (
    <VariantContext.Provider value={v}>
      <div
        className={cx(
          "relative isolate shrink-0",
          vertical
            ? "flex"
            : "block max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          // The track lives on the stacking root, so the measured thumb paints between track and labels.
          v === "segmented" && "w-fit max-w-full rounded-pill bg-(color:--ui-seg-track) p-[3px]",
        )}
      >
        <RACTabList
          {...props}
          className={composeRenderProps(className, (cn) =>
            cx(
              "flex",
              v === "segmented"
                ? "flex-row gap-0.5"
                : vertical
                  ? "flex-col shadow-[inset_-1px_0_0_var(--ui-tone-3)] pr-px"
                  : "flex-row gap-(--ui-gap) shadow-[inset_0_-1px_0_var(--ui-tone-3)]",
              cn,
            ),
          )}
        />
        <MeasuredIndicator
          selectedSelector='[role="tab"][aria-selected="true"]'
          itemSelector='[role="tab"]'
          selectionKey={state?.selectedKey}
          className={
            v === "segmented"
              ? "-z-10 h-(--ind-h) w-(--ind-w) translate-x-(--ind-x) translate-y-(--ind-y) rounded-pill bg-(color:--ui-seg-thumb) shadow-[var(--ui-shadow-raise)]"
              : vertical
                ? "h-(--ind-h) w-0.5 translate-x-[calc(var(--ind-x)+var(--ind-w)-1px)] translate-y-(--ind-y) rounded-pill bg-ink"
                : "h-0.5 w-(--ind-w) translate-x-(--ind-x) translate-y-[calc(var(--ind-y)+var(--ind-h)-1px)] rounded-pill bg-ink"
          }
        />
      </div>
    </VariantContext.Provider>
  );
}

export function Tab({ className, ...props }: TabProps) {
  const variant = useContext(VariantContext);
  return (
    <RACTab
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(
          "relative flex cursor-default select-none items-center gap-1.5 font-text font-medium",
          "text-(length:--ui-fs-sm) transition-colors duration-(--a-dur-1) ease-atelier-out data-disabled:opacity-40",
          variant === "segmented"
            ? "h-[calc(var(--ui-h-md)-6px)] rounded-pill px-(--ui-px-sm) text-ink-2 data-hovered:text-ink data-selected:text-ink focus-visible:-outline-offset-1"
            : "h-(--ui-h-md) px-(--ui-px-xs) text-ink-2 data-hovered:text-ink data-selected:text-ink focus-visible:-outline-offset-2",
          cn,
        ),
      )}
    />
  );
}

export function TabPanel({ className, ...props }: TabPanelProps) {
  return (
    <RACTabPanel
      {...props}
      className={composeRenderProps(className, (cn) => cx("min-h-0 flex-1 focus-visible:-outline-offset-2", cn))}
    />
  );
}
