/**
 * Read access to the curated library catalog (public/library/catalog.json, produced by codex-assets).
 * Cached by mtime. Returns null while the catalog does not exist yet. OWNER: atelier-platform.
 */
import fs from "node:fs";
import path from "node:path";
import { libraryCatalogSchema, type LibraryCatalog } from "@/contracts/asset";

let cache: { file: string; mtimeMs: number; catalog: LibraryCatalog | null } | null = null;

export function catalogFile(): string {
  return path.join(process.cwd(), "public", "library", "catalog.json");
}

export function loadCatalog(): LibraryCatalog | null {
  const file = catalogFile();
  let mtimeMs: number;
  try {
    mtimeMs = fs.statSync(file).mtimeMs;
  } catch {
    return null;
  }
  if (cache && cache.file === file && cache.mtimeMs === mtimeMs) return cache.catalog;
  let catalog: LibraryCatalog | null = null;
  try {
    const parsed = libraryCatalogSchema.safeParse(JSON.parse(fs.readFileSync(file, "utf8")));
    if (parsed.success) catalog = parsed.data;
    else console.warn("[library] catalog.json does not match libraryCatalogSchema; fabric ids are not validated");
  } catch (err) {
    console.warn("[library] could not read catalog.json", err);
  }
  cache = { file, mtimeMs, catalog };
  return catalog;
}

/** Fabric ids known to the library, or null when the catalog is unavailable (validation is then skipped). */
export function knownFabricIds(): Set<string> | null {
  const catalog = loadCatalog();
  return catalog ? new Set(catalog.materials.map((m) => m.id)) : null;
}
