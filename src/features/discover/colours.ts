/**
 * A piece's colours as the designer set them, from its design state: every visible part with an explicit colour
 * override, near-duplicates merged (uiws's perceptual distance, so the strip agrees with the version lane). Parts left
 * "as authored" or carrying only a fabric are skipped: their visible colour lives in the asset and texture, and a
 * tint default (white) would misreport the cloth. Empty when nothing was set — callers then show no strip.
 */
import type { DesignState } from "@/contracts/design-state";
import { colourDistance } from "@/features/project/logic/palette";

export function partColours(state: DesignState, max = 5): string[] {
  const out: string[] = [];
  for (const override of Object.values(state.parts)) {
    if (override.visible === false || !override.color) continue;
    const hex = override.color.toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hex)) continue;
    if (out.some((h) => colourDistance(h, hex) < 40)) continue;
    out.push(hex);
    if (out.length === max) break;
  }
  return out;
}
