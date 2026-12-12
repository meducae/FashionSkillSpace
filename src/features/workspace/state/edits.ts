/**
 * Pure edit operations on the working DesignState, one per UI intent.
 * Every function returns a NEW state (structural sharing where cheap) and never mutates its input.
 * Fields set to `undefined` are removed, so "reset to fabric/authored value" is an explicit, diffable change.
 */
import type {
  AccessoryPlacement,
  DesignState,
  PartOverride,
  PartOverrideField,
  Presentation,
  Vec3,
} from "@/contracts/design-state";
import type { FabricMaterial } from "@/contracts/asset";

type PartPatch = { [K in keyof PartOverride]?: PartOverride[K] | undefined };

function cleanOverride(override: PartOverride): PartOverride | null {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(override)) if (v !== undefined) out[k] = v;
  return Object.keys(out).length > 0 ? (out as PartOverride) : null;
}

function withPart(parts: Record<string, PartOverride>, partId: string, next: PartOverride | null) {
  const copy = { ...parts };
  if (next) copy[partId] = next;
  else delete copy[partId];
  return copy;
}

/** Merge fields into one part's override. `undefined` removes a field (back to fabric/authored value). */
export function setPartFields(state: DesignState, partId: string, patch: PartPatch): DesignState {
  const current = state.parts[partId] ?? {};
  const next = cleanOverride({ ...current, ...patch } as PartOverride);
  return { ...state, parts: withPart(state.parts, partId, next) };
}

export function clearPartFields(state: DesignState, partId: string, fields: readonly PartOverrideField[]): DesignState {
  const current = state.parts[partId];
  if (!current) return state;
  const copy: Record<string, unknown> = { ...current };
  for (const f of fields) delete copy[f];
  return { ...state, parts: withPart(state.parts, partId, cleanOverride(copy as PartOverride)) };
}

/** Remove every override of a part: it renders exactly as authored in the base asset. */
export function resetPart(state: DesignState, partId: string): DesignState {
  if (!state.parts[partId]) return state;
  return { ...state, parts: withPart(state.parts, partId, null) };
}

/** Finish fields that describe a fabric's physical character; replaced when the fabric changes. */
export const FINISH_FIELDS = ["roughness", "metalness", "sheen", "sheenColor", "sheenRoughness"] as const;

/**
 * Apply a library fabric to parts.
 * - Finish overrides are cleared so the new fabric's own character (roughness, sheen…) shows.
 * - A colour override is KEPT when the fabric is tintable ("this burgundy, now in silk"), cleared otherwise
 *   (a non-tintable fabric such as a printed or metallic lamé would otherwise be tinted wrongly).
 * - Pattern placement is kept (it is relative to the fabric tile size).
 */
export function applyFabric(
  state: DesignState,
  partIds: readonly string[],
  fabric: Pick<FabricMaterial, "id" | "tintable">,
): DesignState {
  let parts = state.parts;
  for (const partId of partIds) {
    const current: PartPatch = { ...(parts[partId] ?? {}) };
    for (const f of FINISH_FIELDS) current[f] = undefined;
    if (!fabric.tintable) current.color = undefined;
    current.material = fabric.id;
    parts = withPart(parts, partId, cleanOverride(current as PartOverride));
  }
  return parts === state.parts ? state : { ...state, parts };
}

export function setPartVisible(state: DesignState, partId: string, visible: boolean): DesignState {
  // `visible: true` is the authored default, so it is stored as "no override".
  return setPartFields(state, partId, { visible: visible ? undefined : false });
}

export function setPresentation(state: DesignState, patch: Partial<Presentation>): DesignState {
  const next: Presentation = { ...state.presentation };
  for (const [k, v] of Object.entries(patch) as [keyof Presentation, unknown][]) {
    if (v === undefined) delete (next as Record<string, unknown>)[k];
    else (next as Record<string, unknown>)[k] = v;
  }
  return { ...state, presentation: next };
}

/* ------------------------------------------------------------------ */
/* Accessories (the Look)                                              */
/* ------------------------------------------------------------------ */

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

const CM = 0.01;
const GAP = 8 * CM;

/**
 * Deterministic "flat lay" placement: accessories line up to the right of the garment, resting on the garment's
 * lowest point, spaced by their own widths. Stylists then refine the transform in the inspector.
 */
export function defaultAccessoryTransform(
  garment: Bounds,
  accessory: Bounds,
  existing: readonly AccessoryPlacement[],
  existingBounds: (placement: AccessoryPlacement) => Bounds | null,
): AccessoryPlacement["transform"] {
  let cursor = garment.max[0] + GAP;
  for (const placed of existing) {
    const b = existingBounds(placed);
    if (!b) continue;
    // Right edge of an already placed accessory (rotation ignored: flat-lay items are not rotated by default).
    const right = placed.transform.position[0] + b.max[0] * placed.transform.scale;
    cursor = Math.max(cursor, right + GAP);
  }
  const width = accessory.max[0] - accessory.min[0];
  const centreZ = (garment.min[2] + garment.max[2]) / 2;
  const x = cursor + width / 2 - (accessory.min[0] + accessory.max[0]) / 2;
  const y = garment.min[1] - accessory.min[1];
  const z = centreZ - (accessory.min[2] + accessory.max[2]) / 2;
  const r = (n: number) => Math.round(n * 1e4) / 1e4;
  return { position: [r(x), r(y), r(z)], rotation: [0, 0, 0], scale: 1 };
}

export function addAccessory(state: DesignState, placement: AccessoryPlacement): DesignState {
  if (state.accessories.some((a) => a.id === placement.id)) return state;
  return { ...state, accessories: [...state.accessories, placement] };
}

export function removeAccessory(state: DesignState, accessoryId: string): DesignState {
  const accessories = state.accessories.filter((a) => a.id !== accessoryId);
  return accessories.length === state.accessories.length ? state : { ...state, accessories };
}

export function updateAccessory(
  state: DesignState,
  accessoryId: string,
  patch: Partial<Pick<AccessoryPlacement, "visible" | "transform">>,
): DesignState {
  let changed = false;
  const accessories = state.accessories.map((a) => {
    if (a.id !== accessoryId) return a;
    changed = true;
    return { ...a, ...patch, transform: patch.transform ? { ...a.transform, ...patch.transform } : a.transform };
  });
  return changed ? { ...state, accessories } : state;
}

/** Next free accessory id within this design state (`acc-1`, `acc-2`…), stable and human-readable. */
export function nextAccessoryId(state: DesignState): string {
  const used = new Set(state.accessories.map((a) => a.id));
  for (let i = 1; ; i++) if (!used.has(`acc-${i}`)) return `acc-${i}`;
}
