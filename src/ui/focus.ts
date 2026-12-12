/**
 * Keyboard focus rings — OWNER: atelier-components. Pure strings (server-safe); use these everywhere.
 *
 * Tailwind v4 pitfall (QA-008): `outline-none` sets --tw-outline-style:none, and `outline-2` reuses that variable,
 * so `outline-none … data-focus-visible:outline-2` renders NO ring. These helpers start from `outline-hidden`
 * (a transparent outline that stays visible in forced-colours mode) and set the style explicitly.
 *
 *   focusRing        RAC components (data-focus-visible), ring outside the element
 *   focusRingInset   rows and tiles inside scroll containers (ring inside, never clipped)
 *   groupFocusRing   a visual child of a RAC element marked `group/focus` (a custom box inside a label)
 *   nativeFocusRing  plain elements (<a>, <button>) using the browser's :focus-visible
 */
const ring = "outline-2 outline-solid outline-focus";

export const focusRing =
  "outline-hidden data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-focus data-focus-visible:outline-offset-2";

export const focusRingInset =
  "outline-hidden data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-focus data-focus-visible:-outline-offset-2";

/** For a child of an element with the named group `group/focus` (named, so nested groups never leak). */
export const groupFocusRing =
  "group-data-focus-visible/focus:outline-2 group-data-focus-visible/focus:outline-solid group-data-focus-visible/focus:outline-focus group-data-focus-visible/focus:outline-offset-2";

export const nativeFocusRing =
  "outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus focus-visible:outline-offset-2";

/** The ring itself, for static specimens and custom selectors. */
export const focusRingStatic = `${ring} outline-offset-2`;
