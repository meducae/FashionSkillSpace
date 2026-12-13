/**
 * ATELIER 3D icon system. OWNER: atelier-identity.
 *
 *   import { Icon, type IconName } from "@/icons";
 *   <Icon name="orbit" />                       16 px, decorative (aria-hidden)
 *   <Icon name="approve" size={20} />
 *   <Icon name="ai" size={16} label="AI suggestion" />   standalone meaning → role="img" + aria-label
 *
 * - Names are SEMANTIC (what the control means: "adopt", "request-changes"), never visual ("git-merge").
 * - Base set: Phosphor Icons 2.1.1 (MIT), local path data in ./glyphs.ts (no runtime dependency).
 *   Custom glyphs on the same 256 grid where Phosphor has no fitting metaphor: dress-form, fabric, pattern, orbit, ai.
 * - Optical sizing: "regular" (1/16 stroke) at 12–20 px, "light" (3/64 stroke) at 24 px and above, so the rendered
 *   stroke stays ≈1–1.25 px at every size. Override with `weight` only for a deliberate editorial effect.
 * - Colour is always currentColor: set it on the parent (text-ink-2, hover:text-ink …), never on the icon.
 * - Server- and client-safe (no hooks). Regenerate glyphs with src/icons/tools/generate.py.
 */
import type { SVGProps } from "react";
import { glyphs } from "./glyphs";

export type IconName = keyof typeof glyphs;
export type IconSize = 12 | 16 | 20 | 24 | 32;

export const iconNames = Object.keys(glyphs).sort() as IconName[];

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name" | "children" | "width" | "height"> {
  name: IconName;
  /** Rendered size in px (square). Default 16 — the workspace size. */
  size?: IconSize;
  /** Accessible name. Only for icons that carry meaning on their own (no visible text next to them). */
  label?: string;
  /** "auto" picks the optical weight from the size. */
  weight?: "auto" | "regular" | "light";
}

export function Icon({ name, size = 16, label, weight = "auto", className, style, ...rest }: IconProps) {
  const glyph = glyphs[name];
  const light = weight === "light" || (weight === "auto" && size >= 24);
  const a11y = label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      fill="currentColor"
      focusable="false"
      data-icon={name}
      className={className}
      style={{ flex: "none", ...style }}
      {...a11y}
      {...rest}
    >
      {"s" in glyph ? (
        <path
          d={glyph.s}
          fill="none"
          stroke="currentColor"
          strokeWidth={light ? 12 : 16}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d={light ? glyph.l : glyph.r}
          transform={"flip" in glyph && glyph.flip ? "matrix(-1 0 0 1 256 0)" : undefined}
        />
      )}
    </svg>
  );
}
