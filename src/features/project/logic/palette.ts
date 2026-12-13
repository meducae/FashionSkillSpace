/**
 * Dominant colours of a piece for the Line board's palette strip — deterministic, from the design state:
 * each visible part contributes its effective colour (override → fabric → authored), weighted by its share of the
 * garment surface (triangle count as an area proxy). Near-identical colours merge so a strip reads like a
 * fabric card, not a pixel histogram.
 */
import type { AssetPart } from "@/contracts/asset";
import type { DesignState } from "@/contracts/design-state";
import { displayPartName, type PartNameDictionary } from "@/features/workspace/data/part-name";

export interface PaletteSwatch {
  hex: string;
  /** 0..1 share of the visible garment. */
  share: number;
  /** Part names that carry this colour (for the accessible description). */
  parts: string[];
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Perceptual-ish distance (weighted RGB, "redmean"), 0..~765. */
export function colourDistance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}

export function dominantPalette(
  state: DesignState,
  parts: readonly Pick<AssetPart, "id" | "name" | "triangles" | "baseColor">[],
  fabricColour: (fabricId: string) => string | null,
  opts: { max?: number; mergeBelow?: number; partNames?: PartNameDictionary } = {},
): PaletteSwatch[] {
  const max = opts.max ?? 5;
  const mergeBelow = opts.mergeBelow ?? 40;
  const raw: { hex: string; weight: number; name: string }[] = [];
  for (const part of parts) {
    const o = state.parts[part.id] ?? {};
    if (o.visible === false) continue;
    const hex = (o.color ?? (o.material ? fabricColour(o.material) : null) ?? part.baseColor)?.toLowerCase();
    if (!hex || !/^#[0-9a-f]{6}$/.test(hex)) continue;
    raw.push({ hex, weight: Math.max(1, part.triangles), name: displayPartName(part.name, part.id, opts.partNames) });
  }
  const total = raw.reduce((n, r) => n + r.weight, 0);
  if (total === 0) return [];

  const clusters: { hex: string; weight: number; parts: string[] }[] = [];
  for (const r of [...raw].sort((a, b) => b.weight - a.weight)) {
    const near = clusters.find((c) => colourDistance(c.hex, r.hex) < mergeBelow);
    if (near) {
      near.weight += r.weight;
      near.parts.push(r.name);
    } else clusters.push({ hex: r.hex, weight: r.weight, parts: [r.name] });
  }
  clusters.sort((a, b) => b.weight - a.weight);
  const kept = clusters.slice(0, max);
  const keptTotal = kept.reduce((n, c) => n + c.weight, 0);
  return kept.map((c) => ({ hex: c.hex, share: c.weight / keptTotal, parts: c.parts }));
}
