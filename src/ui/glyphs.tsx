/**
 * Built-in glyphs used INSIDE src/ui components (chevrons, check, close, status marks…). OWNER: atelier-components.
 * This is now atelier-identity's icon system (`@/icons`: Phosphor 2.1.1 MIT + custom glyphs, optical weights).
 * The indirection stays so the component system has one place that decides which icons it depends on.
 * Feature code imports `Icon` from "@/icons" directly.
 */
import { Icon, type IconName, type IconProps } from "@/icons";

export type GlyphName = Extract<
  IconName,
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
  | "grip"
  | "ai"
  | "edit"
  | "clock"
  | "approve"
  | "request-changes"
  | "history"
  | "fabric"
>;

export type GlyphProps = Omit<IconProps, "name"> & { name: GlyphName };

export function Glyph(props: GlyphProps) {
  return <Icon {...props} />;
}
