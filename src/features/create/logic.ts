/**
 * Pure state logic of the garment builder (D-022). It reuses the studio's own edit functions, so a garment styled here
 * is exactly what the studio would have produced, and V1 is that state.
 */
import type { CameraPose, DesignState, Vec3 } from "@/contracts/design-state";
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
  if (placed) return withFraming(removeAccessory(state, placed.id), garment, all);
  const transform = defaultAccessoryTransform(garment.manifest.bounds, a.bounds, state.accessories, (p) => {
    const other = all.find((x) => x.assetId === p.assetId);
    return other ? other.bounds : null;
  });
  const next = addAccessory(state, { id: nextAccessoryId(state), assetId: a.assetId, blobHash: a.blobHash, transform, parts: {}, visible: true });
  return withFraming(next, garment, all);
}

const THREE_QUARTER: Vec3 = [0.64, 0.17, 1];
const FRAMING_FOV = 32;
const FRAMING_ASPECT = 1;

/**
 * The engine frames the garment alone (src/three/math.ts frameView), so a bag set beside it falls outside the picture.
 * With accessories, the piece carries a three-quarter camera pose over garment + accessories: the builder's preview
 * and the studio then open on the whole look. Same arithmetic as frameView (aspect 1, fov 32), without three.js.
 * No accessories: no pose, and the engine frames the garment as before.
 */
export function framingFor(g: BuilderGarment, state: DesignState, all: readonly BuilderAccessory[]): CameraPose | undefined {
  if (state.accessories.length === 0) return undefined;
  const min: Vec3 = [...g.manifest.bounds.min];
  const max: Vec3 = [...g.manifest.bounds.max];
  for (const placed of state.accessories) {
    const a = all.find((x) => x.assetId === placed.assetId);
    if (!a) continue;
    const { position, scale } = placed.transform;
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], position[i] + a.bounds.min[i] * scale);
      max[i] = Math.max(max[i], position[i] + a.bounds.max[i] * scale);
    }
  }
  const target: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const back = normalise(THREE_QUARTER);
  const right = normalise(cross([0, 1, 0], back));
  const up = cross(back, right);
  const slope = Math.tan((FRAMING_FOV * Math.PI) / 360);
  let distance = 0.001;
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) {
    const p: Vec3 = [x - target[0], y - target[1], z - target[2]];
    const half = Math.max(Math.abs(dot(p, right)) / FRAMING_ASPECT, Math.abs(dot(p, up)));
    distance = Math.max(distance, dot(p, back) + half / (0.83 * slope));
  }
  const position: Vec3 = [target[0] + back[0] * distance, target[1] + back[1] * distance, target[2] + back[2] * distance];
  return { position, target, fov: FRAMING_FOV };
}

function withFraming(state: DesignState, g: BuilderGarment, all: readonly BuilderAccessory[]): DesignState {
  const camera = framingFor(g, state, all);
  const presentation = { ...state.presentation };
  delete presentation.camera;
  return { ...state, presentation: camera ? { ...presentation, camera } : presentation };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalise = (a: Vec3): Vec3 => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** Number of styling decisions made (for the stage summary). */
export function changesCount(state: DesignState): number {
  const parts = Object.values(state.parts).reduce((n, o) => n + (o.material ? 1 : 0) + (o.color ? 1 : 0), 0);
  return parts + state.accessories.length;
}

/**
 * Parts that follow another part unless they were styled on their own: a shirt's body carries its front panel and
 * button placket (the seed casts the same link, src/seed/content/library-ids.ts LINKED_PARTS). By manifest part name.
 */
export const LINKED_BY_NAME: Readonly<Record<string, readonly string[]>> = { body: ["front-panel", "button-detail"] };

export function withLinked(g: BuilderGarment, partIds: readonly string[], own: ReadonlySet<string>): string[] {
  const out = new Set(partIds);
  for (const id of partIds) {
    const name = g.manifest.parts.find((p) => p.id === id)?.name ?? "";
    for (const linkedName of LINKED_BY_NAME[name] ?? []) {
      const linked = g.manifest.parts.find((p) => p.name === linkedName);
      if (linked && !own.has(linked.id)) out.add(linked.id);
    }
  }
  return [...out];
}

/** The plain fabric a colour goes on when a part still wears its original printed cloth. */
export const PLAIN_FABRIC_ID = "cotton-poplin";

/**
 * Parts whose original cloth is printed (a base-colour texture) and that have no fabric chosen yet: a colour there
 * would tint the print (a "terracotta plaid"), not make the part terracotta. These get the plain fabric first.
 */
export function printedOriginals(g: BuilderGarment, state: DesignState, partIds: readonly string[]): string[] {
  return partIds.filter((id) => {
    if (state.parts[id]?.material) return false;
    return g.manifest.parts.find((p) => p.id === id)?.textures.includes("baseColor") ?? false;
  });
}
