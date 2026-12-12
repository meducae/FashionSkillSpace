"use client";
/**
 * Tabs — RAC Tabs with a hairline baseline and an ink indicator that travels between tabs (280 ms).
 * Use for switching views of the same object (Inspector · Notes · History), not for navigation between pages.
 */
import {
  SelectionIndicator,
  Tab as RACTab,
  TabList as RACTabList,
  TabPanel as RACTabPanel,
  Tabs as RACTabs,
  composeRenderProps,
  type TabListProps,
  type TabPanelProps,
  type TabProps,
  type TabsProps,
} from "react-aria-components";
import { cx } from "./cx";

export function Tabs({ className, ...props }: TabsProps) {
  return (
    <RACTabs
      {...props}
      className={composeRenderProps(className, (cn, { orientation }) =>
        cx("flex min-w-0", orientation === "vertical" ? "flex-row" : "flex-col", cn),
      )}
    />
  );
}

export function TabList<T extends object>({ className, ...props }: TabListProps<T>) {
  return (
    <RACTabList
      {...props}
      className={composeRenderProps(className, (cn, { orientation }) =>
        cx(
          "flex shrink-0",
          orientation === "vertical"
            ? "flex-col border-r border-line pr-px"
            : "flex-row gap-(--ui-gap) border-b border-line",
          cn,
        ),
      )}
    />
  );
}

export function Tab({ className, children, ...props }: TabProps) {
  return (
    <RACTab
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(
          "group relative flex h-(--ui-h-md) cursor-default select-none items-center gap-1.5 px-(--ui-px-xs) font-text font-medium",
          "text-(length:--ui-fs-sm) text-ink-3 transition-colors duration-(--a-dur-1) ease-atelier-out",
          "data-hovered:text-ink-2 data-selected:text-ink data-disabled:opacity-40",
          "focus-visible:-outline-offset-2",
          cn,
        ),
      )}
    >
      {composeRenderProps(children, (c) => (
        <>
          {c}
          <SelectionIndicator
            className={cx(
              "absolute bg-ink transition-[translate,width,height] duration-(--a-dur-3) ease-atelier-out",
              "inset-x-0 -bottom-px h-0.5",
              "in-data-[orientation=vertical]:inset-x-auto in-data-[orientation=vertical]:inset-y-1 in-data-[orientation=vertical]:-right-px in-data-[orientation=vertical]:h-auto in-data-[orientation=vertical]:w-0.5",
            )}
          />
        </>
      ))}
    </RACTab>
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
