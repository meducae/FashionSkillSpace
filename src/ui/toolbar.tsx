"use client";
/**
 * Toolbar — a group of controls with arrow-key navigation (one Tab stop in, one out). Use for tool rails
 * (orientation="vertical") and contextual bars. Always give it an aria-label.
 */
import {
  Group,
  Toolbar as RACToolbar,
  composeRenderProps,
  type GroupProps,
  type ToolbarProps as RACToolbarProps,
} from "react-aria-components";
import { createContext, useContext } from "react";
import { cx } from "./cx";
import { Separator } from "./separator";

export type ToolbarProps = RACToolbarProps;

const OrientationContext = createContext<"horizontal" | "vertical">("horizontal");

export function Toolbar({ className, orientation = "horizontal", ...props }: ToolbarProps) {
  return (
    <OrientationContext.Provider value={orientation}>
      <RACToolbar
        {...props}
        orientation={orientation}
        className={composeRenderProps(className, (cn) =>
          cx("flex items-center gap-0.5", orientation === "vertical" ? "flex-col" : "flex-row", cn),
        )}
      />
    </OrientationContext.Provider>
  );
}

/** Visual + semantic grouping inside a toolbar. */
export function ToolbarGroup({ className, ...props }: GroupProps) {
  return (
    <Group
      {...props}
      className={composeRenderProps(className, (cn) => cx("flex items-center gap-0.5 in-data-[orientation=vertical]:flex-col", cn))}
    />
  );
}

/** Hairline between toolbar groups; its orientation follows the toolbar automatically. */
export function ToolbarSeparator({ className }: { className?: string }) {
  const toolbar = useContext(OrientationContext);
  const orientation = toolbar === "horizontal" ? "vertical" : "horizontal";
  return (
    <Separator
      orientation={orientation}
      className={cx(orientation === "vertical" ? "mx-1 my-1" : "mx-1 my-1 w-auto! self-stretch", className)}
    />
  );
}
