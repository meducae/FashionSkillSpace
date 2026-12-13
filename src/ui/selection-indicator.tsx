"use client";
/**
 * Measured selection indicator for Tabs and single-select ToggleButtonGroups.
 *
 * Why not RAC's <SelectionIndicator>: its SharedElement FLIP stores a snapshot on unmount and replays it on the next
 * mount. Under React StrictMode (dev) or a remount after a layout shift, the reset frame can be cancelled and the
 * indicator stays stuck at an offset (we saw a tab underline struck through its label). Here the indicator is
 * positioned from the selected item's layout box (offsetLeft/Top/Width/Height, ResizeObserver-tracked) and only
 * starts animating after the first placement, so it never travels in from (0,0) or sticks mid-way.
 *
 * The component renders an absolutely positioned element inside `container`, which must be `position: relative`
 * and the offsetParent of the items. It exposes --ind-x/y/w/h for the caller's classes.
 */
import { useLayoutEffect, useRef } from "react";
import { cx } from "./cx";

export interface MeasuredIndicatorProps {
  /** CSS selector of the selected item, relative to the container (the indicator's parent element). */
  selectedSelector: string;
  /** Selector of all items, observed for size changes (locale switches change label widths). */
  itemSelector: string;
  /** Changes whenever the selection changes (e.g. the selected key). */
  selectionKey: unknown;
  className?: string;
}

export function MeasuredIndicator({ selectedSelector, itemSelector, selectionKey, className }: MeasuredIndicatorProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const ind = ref.current;
    const container = ind?.parentElement;
    if (!ind || !container) return;
    let frame = 0;
    const place = () => {
      const target = container.querySelector<HTMLElement>(selectedSelector);
      if (!target) {
        ind.style.opacity = "0";
        return;
      }
      ind.style.opacity = "1";
      ind.style.setProperty("--ind-x", `${target.offsetLeft}px`);
      ind.style.setProperty("--ind-y", `${target.offsetTop}px`);
      ind.style.setProperty("--ind-w", `${target.offsetWidth}px`);
      ind.style.setProperty("--ind-h", `${target.offsetHeight}px`);
      if (!("ready" in ind.dataset)) {
        frame = requestAnimationFrame(() => {
          ind.dataset.ready = "";
        });
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(container);
    container.querySelectorAll(itemSelector).forEach((n) => ro.observe(n));
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [selectedSelector, itemSelector, selectionKey]);

  return (
    <span
      ref={ref}
      aria-hidden
      className={cx(
        "pointer-events-none absolute top-0 left-0 opacity-0",
        "data-ready:transition-[translate,width,height] data-ready:duration-(--a-dur-3) data-ready:ease-atelier-out",
        className,
      )}
    />
  );
}
