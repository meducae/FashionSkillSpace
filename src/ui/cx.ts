/**
 * Join class names, skipping falsy values. OWNER: atelier-components.
 * There is deliberately no tailwind-merge: a component's `className` prop is for layout and placement
 * (margin, width, grid/flex placement), never for overriding visual styles — use the component's variants.
 *
 * Every component imports this module, so it also carries the component token layer (ui.css): density
 * variables and overlay keyframes are present on any page that renders an ATELIER component.
 */
import "./ui.css";

export type ClassValue = string | false | null | undefined | 0;

export function cx(...values: ClassValue[]): string {
  let out = "";
  for (const v of values) {
    if (v) out = out ? `${out} ${v}` : v;
  }
  return out;
}
