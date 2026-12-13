/**
 * Generated parts ↔ garment regions. A generated part's NAME is its region (D-023); the id is assigned by the asset
 * pipeline, which may prune or reorder materials, so the mapping is always read from the manifest by name.
 */
import type { AssetManifest } from "@/contracts/asset";
import type { PartOverride } from "@/contracts/design-state";
import { GARMENT_REGIONS, type GarmentRegion } from "@/contracts/garment";

export type RegionParts = Partial<Record<GarmentRegion, string>>;

const isRegion = (name: string): name is GarmentRegion => (GARMENT_REGIONS as readonly string[]).includes(name);

/** Part id per region in a generated base's manifest. */
export function regionPartsOf(manifest: AssetManifest): RegionParts {
  const out: RegionParts = {};
  for (const p of manifest.parts) if (isRegion(p.name)) out[p.name] = p.id;
  return out;
}

/** The region a part is, if it is a generated garment part. */
export function regionOfPart(manifest: AssetManifest, partId: string | null): GarmentRegion | null {
  if (!partId) return null;
  const name = manifest.parts.find((p) => p.id === partId)?.name;
  return name && isRegion(name) ? name : null;
}

/**
 * Part overrides (fabric, colour, finish) carried onto a regenerated base by region name: the collar keeps its fabric
 * when pockets are added. Regions that no longer exist drop their overrides; new regions start as generated.
 */
export function carryByRegion(
  parts: Record<string, PartOverride>,
  from: RegionParts,
  to: RegionParts,
): Record<string, PartOverride> {
  const out: Record<string, PartOverride> = {};
  for (const region of GARMENT_REGIONS) {
    const oldId = from[region];
    const newId = to[region];
    const override = oldId ? parts[oldId] : undefined;
    if (newId && override) out[newId] = structuredClone(override);
  }
  return out;
}
