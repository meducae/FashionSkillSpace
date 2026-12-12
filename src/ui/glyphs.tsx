/**
 * Built-in glyphs used INSIDE src/ui components (chevrons, check, close…). OWNER: atelier-components.
 *
 * This is the single indirection between the component system and the icon system. Its API mirrors
 * atelier-identity's `@/icons` (`<Icon name size label className />`, same names), so when `src/icons` lands
 * this file becomes a re-export and no component changes.
 *
 * TEMPORARY: until then these are plain geometric strokes on a 16-unit grid (1.5 stroke, round caps).
 * Feature code must not import Glyph — use `@/icons`.
 */
import type { SVGProps } from "react";

export type GlyphName =
  | "chevron-down"
  | "chevron-up"
  | "chevron-right"
  | "chevron-left"
  | "check"
  | "close"
  | "minus"
  | "plus"
  | "search"
  | "eyedropper"
  | "more"
  | "info"
  | "warning"
  | "error"
  | "success"
  | "external-link"
  | "grip";

const STROKE: Partial<Record<GlyphName, string>> = {
  "chevron-down": "M4 6.25l4 4 4-4",
  "chevron-up": "M4 9.75l4-4 4 4",
  "chevron-right": "M6.25 4l4 4-4 4",
  "chevron-left": "M9.75 4l-4 4 4 4",
  check: "M3.5 8.5l3 3 6-7",
  close: "M4.25 4.25l7.5 7.5M11.75 4.25l-7.5 7.5",
  minus: "M3.75 8h8.5",
  plus: "M8 3.75v8.5M3.75 8h8.5",
  search: "M10.4 10.4L13.25 13.25M11.25 7a4.25 4.25 0 1 1-8.5 0 4.25 4.25 0 0 1 8.5 0z",
  eyedropper: "M9.25 4.25l2.5 2.5M10.5 3l1-1a1.77 1.77 0 0 1 2.5 2.5l-1 1-2.5-2.5zM9.75 5.5L4 11.25V12h.75L10.5 6.25",
  info: "M8 7.25v4M14.25 8A6.25 6.25 0 1 1 1.75 8a6.25 6.25 0 0 1 12.5 0z",
  warning: "M8 6.5v3M7.13 2.5L1.9 11.75A1 1 0 0 0 2.77 13.25h10.46a1 1 0 0 0 .87-1.5L8.87 2.5a1 1 0 0 0-1.74 0z",
  error: "M8 4.75v4M14.25 8A6.25 6.25 0 1 1 1.75 8a6.25 6.25 0 0 1 12.5 0z",
  success: "M5.5 8.25l1.75 1.75 3.25-3.75M14.25 8A6.25 6.25 0 1 1 1.75 8a6.25 6.25 0 0 1 12.5 0z",
  "external-link": "M7 3.5H3.5v9h9V9M9.5 2.75h3.75V6.5M13.25 2.75L7.5 8.5",
};

/** Filled dots (drawn as circles) for glyphs that are dots, plus the "i"/"!" dots of status glyphs. */
const DOTS: Partial<Record<GlyphName, [number, number][]>> = {
  more: [
    [3.5, 8],
    [8, 8],
    [12.5, 8],
  ],
  grip: [
    [6, 4],
    [10, 4],
    [6, 8],
    [10, 8],
    [6, 12],
    [10, 12],
  ],
  info: [[8, 5]],
  warning: [[8, 11.5]],
  error: [[8, 11.25]],
};

export interface GlyphProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: GlyphName;
  size?: 16 | 20 | 24;
  /** Only for a glyph that stands alone; otherwise it is decorative and hidden from assistive tech. */
  label?: string;
}

export function Glyph({ name, size = 16, label, className, ...rest }: GlyphProps) {
  const d = STROKE[name];
  const dots = DOTS[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      focusable="false"
      {...rest}
    >
      {d ? (
        <path d={d} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
      {dots?.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={name === "grip" ? 1 : 1.1} fill="currentColor" />
      ))}
    </svg>
  );
}
