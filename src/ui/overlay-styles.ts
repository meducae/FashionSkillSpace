/**
 * Shared overlay motion & surfaces — OWNER: atelier-components. Pure strings (server-safe).
 * Motion: a 4px travel away from the trigger + fade, 180 ms in / 120 ms out, ease-atelier-out.
 * prefers-reduced-motion collapses durations globally (src/styles/globals.css).
 */

/** Placement-aware travel for RAC Popover / Tooltip (they expose data-placement). */
export const popMotion =
  "data-[placement=top]:[--ui-pop-y:4px] data-[placement=bottom]:[--ui-pop-y:-4px] " +
  "data-[placement=left]:[--ui-pop-x:4px] data-[placement=right]:[--ui-pop-x:-4px] " +
  "data-entering:animate-[ui-pop-in_var(--a-dur-2)_var(--a-ease-out)] " +
  "data-exiting:animate-[ui-pop-out_var(--a-dur-1)_var(--a-ease-out)]";

/** Popover / menu / listbox panel surface. */
export const overlaySurface =
  "bg-(color:--ui-overlay-bg) text-ink border border-(color:--ui-overlay-border) rounded-sm shadow-overlay font-text outline-hidden";
