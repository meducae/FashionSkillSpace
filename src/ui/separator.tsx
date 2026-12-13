"use client";
/** Separator — a 1px hairline rule (the ATELIER default for structure; prefer it to boxes). */
import { Separator as RACSeparator, type SeparatorProps as RACSeparatorProps } from "react-aria-components";
import { cx } from "./cx";

export interface SeparatorProps extends Omit<RACSeparatorProps, "className"> {
  /** `strong` for structural rules between major regions. */
  tone?: "default" | "strong";
  className?: string;
}

export function Separator({ tone = "default", className, ...props }: SeparatorProps) {
  return (
    <RACSeparator
      {...props}
      className={cx(
        "shrink-0 border-0",
        tone === "strong" ? "bg-line-strong" : "bg-line",
        "aria-[orientation=vertical]:h-auto aria-[orientation=vertical]:w-px aria-[orientation=vertical]:self-stretch",
        "not-aria-[orientation=vertical]:h-px not-aria-[orientation=vertical]:w-full",
        className,
      )}
    />
  );
}
