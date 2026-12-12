"use client";
/**
 * Tabs — RAC Tabs with a hairline baseline and an ink indicator that travels between tabs (280 ms).
 * Use for switching views of the same object (Inspector · Notes · History), not for navigation between pages.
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
  type TabListProps,
  type TabPanelProps,
  type TabProps,
  type TabsProps,
} from "react-aria-components";
import { createContext, useContext } from "react";
import { cx } from "./cx";
import { MeasuredIndicator } from "./selection-indicator";

const OrientationContext = createContext<"horizontal" | "vertical">("horizontal");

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

export function TabList<T extends object>({ className, ...props }: TabListProps<T>) {
  const orientation = useContext(OrientationContext);
  const state = useContext(TabListStateContext);
  const vertical = orientation === "vertical";
  return (
    <div className={cx("relative shrink-0", vertical ? "flex" : "block")}>
      <RACTabList
        {...props}
        className={composeRenderProps(className, (cn) =>
          cx(
            "flex",
            vertical ? "flex-col border-r border-line pr-px" : "flex-row gap-(--ui-gap) border-b border-line",
            cn,
          ),
        )}
      />
      <MeasuredIndicator
        selectedSelector='[role="tab"][aria-selected="true"]'
        itemSelector='[role="tab"]'
        selectionKey={state?.selectedKey}
        className={cx(
          "bg-ink",
          vertical
            ? "h-(--ind-h) w-0.5 translate-x-[calc(var(--ind-x)+var(--ind-w)-1px)] translate-y-(--ind-y)"
            : "h-0.5 w-(--ind-w) translate-x-(--ind-x) translate-y-[calc(var(--ind-y)+var(--ind-h)-1px)]",
        )}
      />
    </div>
  );
}

export function Tab({ className, ...props }: TabProps) {
  return (
    <RACTab
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(
          "relative flex h-(--ui-h-md) cursor-default select-none items-center gap-1.5 px-(--ui-px-xs) font-text font-medium",
          "text-(length:--ui-fs-sm) text-ink-3 transition-colors duration-(--a-dur-1) ease-atelier-out",
          "data-hovered:text-ink-2 data-selected:text-ink data-disabled:opacity-40",
          "focus-visible:-outline-offset-2",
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
