/**
 * Visual facts for AI suggestions (pure, isomorphic). The displayed colour follows the 3D engine's rule exactly
 * (src/three/asset.ts): a non-tintable fabric shows its own colour; otherwise the override colour, then the
 * fabric's default colour, then the colour authored in the garment file. OWNER: atelier-ai.
 */
import type { DesignStatePatch, PartOverride } from "@/contracts/design-state";

export interface FabricInfo {
  thumbnail: string;
  color: string;
  tintable: boolean;
}

export interface PartLookInput {
  override: PartOverride | null;
  authoredColor: string | null;
}

export interface PartLook {
  /** What the viewport shows (null when the garment file defines no colour and no fabric/colour is set). */
  color: string | null;
  /** Library fabric id, or null for the garment's original material. */
  fabricId: string | null;
}

export function effectiveLook(override: PartOverride | null | undefined, authoredColor: string | null, fabrics: Record<string, FabricInfo>): PartLook {
  const fabricId = override?.material ?? null;
  const fabric = fabricId ? fabrics[fabricId] : undefined;
  const color = (fabric?.tintable !== false && override?.color) || fabric?.color || authoredColor || null;
  return { color, fabricId };
}

/** Apply the patch ops that touch one part to its override (mirrors applyPatch for set_part / clear_part). */
function patchedOverride(base: PartOverride | null, partId: string, patch: DesignStatePatch): PartOverride | null {
  let next: PartOverride | null = base ? { ...base } : null;
  for (const op of patch) {
    if (op.op === "set_part" && op.partId === partId) next = { ...(next ?? {}), ...stripNull(op.set) };
    if (op.op === "clear_part" && op.partId === partId && next) {
      next = { ...next };
      for (const f of op.fields) delete next[f];
    }
  }
  return next;
}

function stripNull(set: PartOverride): PartOverride {
  return Object.fromEntries(Object.entries(set).filter(([, v]) => v !== null && v !== undefined)) as PartOverride;
}

export type LookField = "color" | "material";

export interface PartChangeVisual {
  partId: string;
  before: PartLook;
  after: PartLook;
  /** Which visible look fields change (colour / fabric); other fields (finish, pattern…) are listed as text. */
  fields: LookField[];
}

/** Before → after looks of every part a proposal changes. Parts the summary does not know are skipped. */
export function partChanges(
  patch: DesignStatePatch,
  looks: Record<string, PartLookInput>,
  fabrics: Record<string, FabricInfo>,
): PartChangeVisual[] {
  const partIds = [...new Set(patch.flatMap((op) => (op.op === "set_part" || op.op === "clear_part" ? [op.partId] : [])))];
  const out: PartChangeVisual[] = [];
  for (const partId of partIds) {
    const look = looks[partId];
    if (!look) continue;
    const before = effectiveLook(look.override, look.authoredColor, fabrics);
    const after = effectiveLook(patchedOverride(look.override, partId, patch), look.authoredColor, fabrics);
    const fields: LookField[] = [];
    if (before.fabricId !== after.fabricId) fields.push("material");
    if ((before.color ?? "").toLowerCase() !== (after.color ?? "").toLowerCase()) fields.push("color");
    out.push({ partId, before, after, fields });
  }
  return out;
}

export interface SuggestionGroup<P> {
  /** Stable key: "part:<id>:<fields>" for alternatives on one part, "single:<proposal id>" otherwise. */
  key: string;
  /** The part all options change (alternatives only). */
  partId: string | null;
  /** What the options vary: "color", "material" or "look" (both). Null for a single, multi-part proposal. */
  varies: "color" | "material" | "look" | null;
  proposals: P[];
}

/**
 * Proposals that each change only the visible look (colour and/or fabric) of the SAME single part are
 * alternatives: they become one pickable strip. Everything else stays a single suggestion. Order is preserved
 * (a group sits where its first option was).
 */
export function groupSuggestions<P extends { id: string; patch: DesignStatePatch }>(
  proposals: readonly P[],
  looks: Record<string, PartLookInput>,
  fabrics: Record<string, FabricInfo>,
): SuggestionGroup<P>[] {
  const groups: SuggestionGroup<P>[] = [];
  const byKey = new Map<string, SuggestionGroup<P>>();
  for (const p of proposals) {
    const changes = partChanges(p.patch, looks, fabrics);
    const onlyLook =
      changes.length === 1 &&
      p.patch.every((op) => op.op === "set_part" && Object.keys(stripNull(op.set)).every((k) => k === "color" || k === "material")) &&
      changes[0].fields.length > 0;
    if (!onlyLook) {
      groups.push({ key: `single:${p.id}`, partId: null, varies: null, proposals: [p] });
      continue;
    }
    const { partId } = changes[0];
    const key = `part:${partId}`;
    const existing = byKey.get(key);
    if (existing) existing.proposals.push(p);
    else {
      const group: SuggestionGroup<P> = { key, partId, varies: null, proposals: [p] };
      byKey.set(key, group);
      groups.push(group);
    }
  }
  for (const g of byKey.values()) {
    const fields = new Set(g.proposals.flatMap((p) => partChanges(p.patch, looks, fabrics)[0]?.fields ?? []));
    g.varies = fields.has("color") && fields.has("material") ? "look" : fields.has("material") ? "material" : "color";
  }
  return groups;
}

/** Readable text on a swatch: dark ink on light colours, light ink on dark ones (WCAG relative luminance). */
export function isLightColor(hex: string | null): boolean {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return true;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4;
}
