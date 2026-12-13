/**
 * "Create a design" — pure logic of the design builder: the draft (spec + look by region), the preview state the real
 * engine renders, and what is sent to POST /api/projects/:id/garments. No React, no garment geometry (src/garment).
 */
import type { AccessoryPlacement, DesignState, PartOverride } from "@/contracts/design-state";
import { normalizeGarmentSpec, presetFor, regionsFor, type GarmentRegion, type GarmentSpec, type GarmentType } from "@/contracts/garment";
import type { CreateGarmentDesignInput } from "@/contracts/garment-api";
import { createInitialState, makePartId } from "@/lib/design-state";

export type Look = Partial<Record<GarmentRegion, PartOverride>>;

export interface DesignDraft {
  spec: GarmentSpec;
  look: Look;
  accessories: AccessoryPlacement[];
}

export const newDraft = (type: GarmentType): DesignDraft => ({ spec: presetFor(type), look: {}, accessories: [] });

/**
 * A new type keeps what still makes sense: the spec is re-based on the new type's preset, with the old choices kept
 * where the type offers them (normalised), and the look keeps the regions that still exist.
 */
export function changeType(draft: DesignDraft, type: GarmentType): DesignDraft {
  if (draft.spec.type === type) return draft;
  const spec = presetFor(type);
  return { ...draft, spec, look: lookFor(spec, draft.look) };
}

/** A spec edit (from the editor or AI): normalised, and the look trimmed to the regions the new spec has. */
export function withSpec(draft: DesignDraft, next: GarmentSpec): DesignDraft {
  const spec = normalizeGarmentSpec(next);
  return { ...draft, spec, look: lookFor(spec, draft.look) };
}

/** The look restricted to the regions this spec produces (a removed hood takes its fabric with it). */
export function lookFor(spec: GarmentSpec, look: Look): Look {
  const out: Look = {};
  for (const region of regionsFor(spec)) if (look[region]) out[region] = look[region];
  return out;
}

/** Sets fields on several regions at once (undefined removes a field). */
export function setRegions(look: Look, regions: readonly GarmentRegion[], fields: Partial<PartOverride>): Look {
  const out: Look = { ...look };
  for (const region of regions) {
    const merged: PartOverride = { ...(out[region] ?? {}) };
    for (const [key, value] of Object.entries(fields) as [keyof PartOverride, PartOverride[keyof PartOverride]][]) {
      if (value === undefined) delete merged[key];
      else (merged as Record<string, unknown>)[key] = value;
    }
    if (Object.keys(merged).length) out[region] = merged;
    else delete out[region];
  }
  return out;
}

/** Finish fields a new fabric resets (same rule as the studio's applyFabric): the fabric brings its own finish. */
const FINISH_FIELDS = ["roughness", "metalness", "sheen", "sheenColor", "sheenRoughness"] as const;

/** Puts a fabric on regions exactly as the studio does: finish reset, colour kept only if the fabric takes a tint. */
export function applyFabricToLook(
  look: Look,
  regions: readonly GarmentRegion[],
  fabric: { id: string; tintable: boolean },
  /** Put on regions that have no colour yet (a loud catalog default would show otherwise), tintable fabrics only. */
  natural?: string,
): Look {
  const fields: Partial<PartOverride> = { material: fabric.id };
  for (const f of FINISH_FIELDS) fields[f] = undefined;
  if (!fabric.tintable) fields.color = undefined;
  let out = setRegions(look, regions, fields);
  if (fabric.tintable && natural) {
    const bare = regions.filter((r) => !out[r]?.color);
    if (bare.length) out = setRegions(out, bare, { color: natural });
  }
  return out;
}

/** The value all targeted regions share for a field, or null when they differ or have none. */
export function sharedField<K extends "material" | "color">(look: Look, regions: readonly GarmentRegion[], field: K): PartOverride[K] | null {
  if (regions.length === 0) return null;
  const first = look[regions[0]]?.[field] ?? null;
  return regions.every((r) => (look[r]?.[field] ?? null) === first) ? first : null;
}

/** Regions a fabric or colour can go on (hardware is metal: buttons, zip, pulls). */
export const fabricRegions = (spec: GarmentSpec): GarmentRegion[] => regionsFor(spec).filter((r) => r !== "hardware");

/**
 * Part id of a region in a base generated from this spec: the generator writes one material per region, in
 * regionsFor order, so the id is makePartId(index, region) (src/lib/design-state.ts).
 */
export function partIdFor(spec: GarmentSpec, region: GarmentRegion): string | null {
  const index = regionsFor(spec).indexOf(region);
  return index < 0 ? null : makePartId(index, region);
}

export function regionOfPart(spec: GarmentSpec, partId: string): GarmentRegion | null {
  return regionsFor(spec).find((r, i) => makePartId(i, r) === partId) ?? null;
}

/** What the real engine renders while designing: the locally generated base + the look mapped onto its parts. */
export function previewState(draft: DesignDraft, base: { blobHash: string }): DesignState {
  const state = createInitialState({ assetId: "preview", blobHash: base.blobHash });
  for (const [region, override] of Object.entries(draft.look) as [GarmentRegion, PartOverride][]) {
    const id = partIdFor(draft.spec, region);
    if (id) state.parts[id] = override;
  }
  return { ...state, accessories: draft.accessories, presentation: { ...state.presentation, mannequin: false }, garment: draft.spec };
}

/** The request body for POST /api/projects/:projectId/garments. */
export function createInput(draft: DesignDraft, title: string): CreateGarmentDesignInput {
  return { title, spec: draft.spec, look: { parts: lookFor(draft.spec, draft.look), accessories: draft.accessories } };
}

/** Hex SHA-256 of bytes (the preview base's blob hash), via Web Crypto. */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as unknown as ArrayBuffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
