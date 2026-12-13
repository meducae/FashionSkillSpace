/**
 * Pure state logic of the garment builder (D-022). It reuses the studio's own edit functions, so a garment styled here
 * is exactly what the studio would have produced, and V1 is that state.
 */
import type { DesignState } from "@/contracts/design-state";
import type { LibraryFabric } from "@/features/workspace/data/types";
import { addAccessory, applyFabric, defaultAccessoryTransform, nextAccessoryId, removeAccessory, setPartFields } from "@/features/workspace/state/edits";
import { createInitialState } from "@/lib/design-state";
import type { BuilderAccessory, BuilderGarment } from "./types";

/** "all" styles every part at once; otherwise one part id. */
export type PartTarget = "all" | string;

export function initialStateFor(g: Pick<BuilderGarment, "assetId" | "blobHash">): DesignState {
  const state = createInitialState({ assetId: g.assetId, blobHash: g.blobHash });
  return { ...state, presentation: { ...state.presentation, mannequin: false } };
}

export function targetParts(g: BuilderGarment, target: PartTarget): string[] {
  return target === "all" ? g.manifest.parts.map((p) => p.id) : [target];
}

/** The value shared by every targeted part, or null when they differ (or are unset). */
function shared<T>(values: (T | undefined)[]): T | null {
  if (values.length === 0 || values[0] === undefined) return null;
  return values.every((v) => v === values[0]) ? (values[0] as T) : null;
}

export function currentFabric(state: DesignState, partIds: string[]): string | null {
  return shared(partIds.map((id) => state.parts[id]?.material));
}

export function currentColour(state: DesignState, partIds: string[]): string | null {
  return shared(partIds.map((id) => state.parts[id]?.color?.toLowerCase()));
}

/** Can the targeted parts take a colour? Not when their (shared) fabric is printed rather than tintable. */
export function canTint(state: DesignState, partIds: string[], fabrics: LibraryFabric[]): boolean {
  return partIds.every((id) => {
    const material = state.parts[id]?.material;
    const fabric = material ? fabrics.find((f) => f.id === material) : null;
    return !fabric || fabric.tintable;
  });
}

export function withFabric(state: DesignState, partIds: string[], fabric: LibraryFabric): DesignState {
  return applyFabric(state, partIds, fabric);
}

export function withColour(state: DesignState, partIds: string[], hex: string): DesignState {
  return partIds.reduce((s, id) => setPartFields(s, id, { color: hex.toLowerCase() }), state);
}

export function hasAccessory(state: DesignState, a: BuilderAccessory): boolean {
  return state.accessories.some((p) => p.assetId === a.assetId);
}

/** Adds the accessory beside the garment (the studio's flat-lay placement) or removes it. */
export function toggleAccessory(
  state: DesignState,
  garment: BuilderGarment,
  a: BuilderAccessory,
  all: BuilderAccessory[],
): DesignState {
  const placed = state.accessories.find((p) => p.assetId === a.assetId);
  if (placed) return removeAccessory(state, placed.id);
  const transform = defaultAccessoryTransform(garment.manifest.bounds, a.bounds, state.accessories, (p) => {
    const other = all.find((x) => x.assetId === p.assetId);
    return other ? other.bounds : null;
  });
  return addAccessory(state, { id: nextAccessoryId(state), assetId: a.assetId, blobHash: a.blobHash, transform, parts: {}, visible: true });
}

/** Number of styling decisions made (for the stage summary). */
export function changesCount(state: DesignState): number {
  const parts = Object.values(state.parts).reduce((n, o) => n + (o.material ? 1 : 0) + (o.color ? 1 : 0), 0);
  return parts + state.accessories.length;
}
