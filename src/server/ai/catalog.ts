/**
 * Fabric/asset library for AI context and validation — a thin layer over the platform's cached catalog
 * reader (src/server/library.ts). A missing catalog is not fatal: the context says the library is
 * unavailable and the validator then rejects every fabric reference. OWNER: atelier-ai.
 */
import type { FabricMaterial, LibraryCatalog } from "@/contracts/asset";
import type { Locale } from "@/contracts/domain";
import { loadCatalog } from "@/server/library";

export async function loadLibraryCatalog(): Promise<LibraryCatalog | null> {
  return loadCatalog();
}

export function fabricName(fabric: FabricMaterial, locale: Locale): string {
  return fabric.name[locale] || fabric.name.en;
}

export function fabricIndex(catalog: LibraryCatalog | null): Map<string, FabricMaterial> {
  return new Map((catalog?.materials ?? []).map((m) => [m.id, m]));
}
