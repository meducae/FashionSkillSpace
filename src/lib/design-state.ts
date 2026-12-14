/**
 * Pure, isomorphic helpers for DesignState: canonical form, hashing, deterministic diff, patches.
 * Used by the server (version integrity), the workspace (compare, AI preview) and the AI layer.
 * OWNER: lead.
 */
import {
  DESIGN_STATE_SCHEMA,
  PART_OVERRIDE_FIELDS,
  type AccessoryPlacement,
  type DesignState,
  type DesignStatePatch,
  type PartOverride,
  type Presentation,
  type StateChange,
} from "@/contracts/design-state";
import type { GarmentSpec } from "@/contracts/garment";

export const DEFAULT_PRESENTATION: Presentation = {
  environment: "atelier",
  exposure: 1,
  background: "#1e2227", // v2 studio stage (--a-viewport, design-system v2 §3D stage); new pieces only
  mannequin: false, // off until the engine fits the dress form to garment bounds (product finding)
};

export function createInitialState(base: { assetId: string; blobHash: string }): DesignState {
  return {
    schema: DESIGN_STATE_SCHEMA,
    base: { assetId: base.assetId, blobHash: base.blobHash },
    parts: {},
    accessories: [],
    presentation: { ...DEFAULT_PRESENTATION },
  };
}

/** Deterministic part id from a glTF material slot. Server (glTF-Transform) and client (three) must agree. */
export function makePartId(materialIndex: number, materialName: string | null | undefined): string {
  const slug = (materialName ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug ? `p${materialIndex}-${slug}` : `p${materialIndex}`;
}

/* ------------------------------------------------------------------ */
/* Canonical form                                                      */
/* ------------------------------------------------------------------ */

const round = (n: number) => Math.round(n * 1e4) / 1e4;

function canonicalValue(value: unknown): unknown {
  if (typeof value === "number") return Object.is(value, -0) ? 0 : round(value);
  if (typeof value === "string") return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : value;
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v === undefined) continue;
      out[key] = canonicalValue(v);
    }
    return out;
  }
  return value;
}

function canonicalParts(parts: Record<string, PartOverride>): Record<string, PartOverride> {
  const out: Record<string, PartOverride> = {};
  for (const id of Object.keys(parts).sort()) {
    const p = canonicalValue(parts[id]) as PartOverride;
    if (Object.keys(p).length > 0) out[id] = p;
  }
  return out;
}

/** Canonical form: sorted keys, lowercase hex, rounded numbers, empty overrides removed, accessories sorted by id. */
export function canonicalizeState(state: DesignState): DesignState {
  return {
    schema: state.schema,
    base: { assetId: state.base.assetId, blobHash: state.base.blobHash.toLowerCase() },
    parts: canonicalParts(state.parts),
    accessories: [...state.accessories]
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((acc) => ({ ...(canonicalValue(acc) as AccessoryPlacement), parts: canonicalParts(acc.parts) })),
    presentation: canonicalValue(state.presentation) as Presentation,
    // Only when present, so states without a spec (library and imported garments) keep their existing hashes.
    ...(state.garment ? { garment: canonicalValue(state.garment) as GarmentSpec } : {}),
  };
}

/** JSON with recursively sorted keys (input should already be canonical for hashing). */
export function stableStringify(value: unknown): string {
  return JSON.stringify(canonicalValue(value));
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashState(state: DesignState): Promise<string> {
  return sha256Hex(stableStringify(canonicalizeState(state)));
}

/* ------------------------------------------------------------------ */
/* Deterministic diff                                                  */
/* ------------------------------------------------------------------ */

function same(a: unknown, b: unknown): boolean {
  return stableStringify(a ?? null) === stableStringify(b ?? null);
}

function diffParts(
  before: Record<string, PartOverride>,
  after: Record<string, PartOverride>,
  push: (partId: string, field: (typeof PART_OVERRIDE_FIELDS)[number], from: unknown, to: unknown) => void,
) {
  const ids = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  for (const id of ids) {
    const a = before[id] ?? {};
    const b = after[id] ?? {};
    for (const field of PART_OVERRIDE_FIELDS) {
      if (!same(a[field], b[field])) push(id, field, a[field] ?? null, b[field] ?? null);
    }
  }
}

/** Spec leaves in a stable, designer-facing order (type, body, neckline, sleeve, closure, hem, pockets, panels). */
const GARMENT_PATHS = [
  "type",
  "body.length",
  "body.ease",
  "body.flare",
  "body.shoulderDrop",
  "neckline",
  "sleeve.length",
  "sleeve.width",
  "sleeve.cuff",
  "closure",
  "hem",
  "pockets.chest",
  "pockets.hip",
  "panels.yoke",
  "panels.side",
  "panels.sleeveStripe",
  "panels.edgeTrim",
] as const;

function leaf(spec: GarmentSpec, path: string): unknown {
  return path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], spec);
}

function diffGarment(a: GarmentSpec | undefined, b: GarmentSpec | undefined, push: (path: string, from: unknown, to: unknown) => void) {
  if (!a && !b) return;
  if (!a || !b) return push("", a ?? null, b ?? null);
  for (const path of GARMENT_PATHS) {
    const from = leaf(a, path);
    const to = leaf(b, path);
    if (!same(from, to)) push(path, from ?? null, to ?? null);
  }
}

/** Every change from `a` to `b`, in a stable order. Never uses AI. */
export function diffStates(a: DesignState, b: DesignState): StateChange[] {
  const A = canonicalizeState(a);
  const B = canonicalizeState(b);
  const changes: StateChange[] = [];

  if (A.base.blobHash !== B.base.blobHash || A.base.assetId !== B.base.assetId) {
    changes.push({ scope: "base", field: "asset", from: A.base.assetId, to: B.base.assetId });
  }

  diffGarment(A.garment, B.garment, (path, from, to) => changes.push({ scope: "garment", path, from, to }));

  diffParts(A.parts, B.parts, (partId, field, from, to) => changes.push({ scope: "part", partId, field, from, to }));

  const accA = new Map(A.accessories.map((x) => [x.id, x]));
  const accB = new Map(B.accessories.map((x) => [x.id, x]));
  for (const id of [...new Set([...accA.keys(), ...accB.keys()])].sort()) {
    const x = accA.get(id);
    const y = accB.get(id);
    if (!x && y) changes.push({ scope: "accessory", accessoryId: id, field: "added", from: null, to: y.assetId });
    else if (x && !y) changes.push({ scope: "accessory", accessoryId: id, field: "removed", from: x.assetId, to: null });
    else if (x && y) {
      if (x.visible !== y.visible)
        changes.push({ scope: "accessory", accessoryId: id, field: "visible", from: x.visible, to: y.visible });
      if (!same(x.transform, y.transform))
        changes.push({ scope: "accessory", accessoryId: id, field: "transform", from: x.transform, to: y.transform });
      if (!same(x.parts, y.parts))
        changes.push({ scope: "accessory", accessoryId: id, field: "parts", from: x.parts, to: y.parts });
    }
  }

  const keys = [...new Set([...Object.keys(A.presentation), ...Object.keys(B.presentation)])].sort() as Array<
    keyof Presentation
  >;
  for (const key of keys) {
    if (!same(A.presentation[key], B.presentation[key]))
      changes.push({
        scope: "presentation",
        field: key,
        from: A.presentation[key] ?? null,
        to: B.presentation[key] ?? null,
      });
  }
  return changes;
}

/** Part ids whose overrides differ between two states (for preview highlighting). */
export function changedPartIds(a: DesignState, b: DesignState): string[] {
  const ids = new Set<string>();
  for (const c of diffStates(a, b)) if (c.scope === "part") ids.add(c.partId);
  return [...ids];
}

/* ------------------------------------------------------------------ */
/* Patches                                                             */
/* ------------------------------------------------------------------ */

/** Apply a patch immutably. Callers validate the result with designStateSchema before persisting. */
export function applyPatch(state: DesignState, patch: DesignStatePatch): DesignState {
  const next: DesignState = structuredClone(state);
  for (const op of patch) {
    switch (op.op) {
      case "set_part": {
        next.parts[op.partId] = { ...(next.parts[op.partId] ?? {}), ...op.set };
        break;
      }
      case "clear_part": {
        const current = { ...(next.parts[op.partId] ?? {}) };
        for (const field of op.fields) delete current[field];
        if (Object.keys(current).length === 0) delete next.parts[op.partId];
        else next.parts[op.partId] = current;
        break;
      }
      case "set_presentation": {
        next.presentation = { ...next.presentation, ...op.set };
        break;
      }
      case "set_accessory_visible": {
        const acc = next.accessories.find((a) => a.id === op.accessoryId);
        if (acc) acc.visible = op.visible;
        break;
      }
    }
  }
  return next;
}
