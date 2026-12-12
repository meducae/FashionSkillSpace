/** How a part currently renders: override → library fabric defaults → as authored in the asset. */
import type { AssetPart } from "@/contracts/asset";
import type { DesignState, PartOverride } from "@/contracts/design-state";
import { stableStringify } from "@/lib/design-state";
import type { Lookups } from "./lookups";
import type { LibraryFabric } from "./types";

export interface ResolvedPart {
  part: AssetPart;
  override: PartOverride;
  fabric: LibraryFabric | null;
  /** Unknown fabric id (not in the library) — shown honestly instead of silently ignored. */
  missingFabricId: string | null;
  color: string | null;
  roughness: number | null;
  metalness: number | null;
  sheen: number | null;
  sheenColor: string | null;
  visible: boolean;
}

export function resolvePart(part: AssetPart, state: DesignState, lookups: Lookups): ResolvedPart {
  const override = state.parts[part.id] ?? {};
  const fabric = override.material ? (lookups.fabric(override.material) ?? null) : null;
  return {
    part,
    override,
    fabric,
    missingFabricId: override.material && !fabric ? override.material : null,
    color: override.color ?? fabric?.defaults.color ?? part.baseColor ?? null,
    roughness: override.roughness ?? fabric?.defaults.roughness ?? null,
    metalness: override.metalness ?? fabric?.defaults.metalness ?? null,
    sheen: override.sheen ?? fabric?.defaults.sheen ?? null,
    sheenColor: override.sheenColor ?? fabric?.defaults.sheenColor ?? null,
    visible: override.visible !== false,
  };
}

/** Parts whose override differs from the version the working copy is based on. */
export function modifiedPartIds(working: DesignState, base: DesignState | null): Set<string> {
  const ids = new Set<string>();
  const a = base?.parts ?? {};
  const b = working.parts;
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (stableStringify(a[id] ?? {}) !== stableStringify(b[id] ?? {})) ids.add(id);
  }
  return ids;
}
