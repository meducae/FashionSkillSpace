"use client";
/**
 * ActionBar: a stage's primary actions, kept in reach on phones. OWNER: atelier-components.
 *
 *   <ActionBar><Button variant="secondary">Back</Button><Button variant="primary">Next: Style</Button></ActionBar>
 *
 * - Below `stickyUntil` (default "lg"): sticks to the bottom of the page on the page colour, with a soft fade above
 *   it (no hairline), full-width buttons, clear of the home indicator, above the BottomNav when one is shown
 *   (--ui-action-bar-offset) and riding above the on-screen keyboard, so the primary action is never hidden.
 * - From `stickyUntil` up: an ordinary right-aligned row in the flow.
 * - Actions never overflow the row: they shrink, and a long label (ru/uz at 320 px) wraps to two centred lines.
 * Place it as a full-width child of the page; it pads itself with the page margin on phones.
 */
import type { ReactNode } from "react";
import { cx } from "./cx";
import { useVisualViewport } from "./use-visual-viewport";

export interface ActionBarProps {
  children: ReactNode;
  /** Breakpoint from which the bar is a plain row. Default "lg". */
  stickyUntil?: "md" | "lg";
  className?: string;
}

const MODE = {
  lg: "lg:static lg:bg-transparent lg:px-0 lg:pt-0 lg:pb-0 lg:before:hidden lg:[&>*]:flex-none",
  md: "md:static md:bg-transparent md:px-0 md:pt-0 md:pb-0 md:before:hidden md:[&>*]:flex-none",
} as const;

export function ActionBar({ children, stickyUntil = "lg", className }: ActionBarProps) {
  const box = useVisualViewport();
  const lift = box && box.keyboardInset > 120 ? box.keyboardInset : 0;
  return (
    <div
      data-ui-action-bar=""
      style={lift ? { translate: `0 -${lift}px` } : undefined}
      className={cx(
        "sticky bottom-(--ui-action-bar-offset) z-30 flex items-center justify-end gap-2 bg-bg",
        "px-(--a-page-margin) pt-3 pb-[max(12px,env(safe-area-inset-bottom))] [&>*]:flex-1",
        // Long ru/uz labels at 320 px: actions share the row and may shrink; a label wraps to two centred lines
        // (inside the button's own height) instead of pushing the row past the left edge.
        "[&>*]:min-w-0 [&>*]:shrink [&>*]:whitespace-normal [&>*]:text-center [&>*]:leading-tight max-sm:[&>*]:px-3",
        "[&_.truncate]:line-clamp-2 [&_.truncate]:whitespace-normal [&_.truncate]:text-center [&_.truncate]:leading-tight",
        "before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-linear-to-t before:from-bg before:to-transparent",
        MODE[stickyUntil],
        className,
      )}
    >
      {children}
    </div>
  );
}
