"use client";
/**
 * ResizeHandle — drop-in for react-resizable-panels' <Separator> (must be a direct child of <Group>).
 * At rest it is the 1px hairline between panels; hover, drag and keyboard focus reveal a 2px focus-blue
 * handle. The hit area extends 4px each side. Keyboard: arrows resize, Enter collapses (library behaviour).
 */
import { useTranslations } from "next-intl";
import { Separator, type SeparatorProps } from "react-resizable-panels";
import { cx } from "./cx";

export function ResizeHandle({ className, ...props }: SeparatorProps) {
  const t = useTranslations("ui.panel");
  return (
    <Separator
      aria-label={t("resize")}
      {...props}
      className={cx(
        "relative shrink-0 bg-line outline-hidden",
        "aria-[orientation=vertical]:w-px aria-[orientation=horizontal]:h-px",
        // hit area
        "after:absolute after:content-['']",
        "aria-[orientation=vertical]:after:inset-y-0 aria-[orientation=vertical]:after:-inset-x-1",
        "aria-[orientation=horizontal]:after:inset-x-0 aria-[orientation=horizontal]:after:-inset-y-1",
        // the revealed handle
        "before:absolute before:z-10 before:bg-transparent before:content-[''] before:transition-colors before:duration-(--a-dur-1)",
        "aria-[orientation=vertical]:before:inset-y-0 aria-[orientation=vertical]:before:left-1/2 aria-[orientation=vertical]:before:w-0.5 aria-[orientation=vertical]:before:-translate-x-1/2",
        "aria-[orientation=horizontal]:before:inset-x-0 aria-[orientation=horizontal]:before:top-1/2 aria-[orientation=horizontal]:before:h-0.5 aria-[orientation=horizontal]:before:-translate-y-1/2",
        "data-[separator=hover]:before:bg-focus/70 data-[separator=active]:before:bg-focus data-[separator=focus]:before:bg-focus",
        "data-[separator=disabled]:opacity-50",
        className,
      )}
    />
  );
}
