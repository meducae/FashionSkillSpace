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

/** Popover / menu / listbox panel surface: a raised plane, a whisper ring (needed on dark planes) and a soft shadow. */
export const overlaySurface =
  "bg-(color:--ui-overlay-bg) text-ink ring-1 ring-[color:var(--ui-overlay-ring)] shadow-[var(--ui-shadow-float)] font-text outline-hidden";

/** Radius per overlay role (brief §06): menus 16–20, popovers 18–24. */
export const overlayShape = {
  menu: "rounded-(--ui-r-menu)",
  popover: "rounded-(--ui-r-popover)",
} as const;
