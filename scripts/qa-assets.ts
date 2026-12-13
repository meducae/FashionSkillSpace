/**
 * Library asset weight (release checklist D3): every catalog model is read with glTF-Transform and checked against its
 * manifest and the budgets: file bytes match `manifest.bytes`, no texture larger than 2048 px on a side, and the file is
 * not bigger than its optimiser input (`originalBytes`). Read-only. Exit 1 on any breach.
 *
 *   npx tsx scripts/qa-assets.ts
 */
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";

const ROOT = path.resolve(__dirname, "..");
const MAX_TEXTURE = 2048;
/** Agreed with the lead for QA-045 (13 Dec): accessories carry ≤ 1024 px textures; per-model byte caps. */
const MAX_TEXTURE_BY_KIND: Record<string, number> = { accessories: 1024 };
const MAX_BYTES: Record<string, number> = { "bag-tote": 2.5 * 1024 * 1024, "shoe-leather": 4 * 1024 * 1024 };

type Entry = { id: string; file: string; group?: string; manifest?: { bytes?: number; originalBytes?: number; triangles?: number } };
const catalog = JSON.parse(readFileSync(path.join(ROOT, "public/library/catalog.json"), "utf8")) as Record<string, Entry[] | unknown>;
const entries = (["garments", "accessories", "mannequins"] as const).flatMap((k) => ((catalog[k] as Entry[] | undefined) ?? []).map((e) => ({ ...e, group: k })));

async function main() {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const problems: string[] = [];
  const rows: string[] = [];
  for (const e of entries) {
    const file = path.join(ROOT, "public", e.file);
    const bytes = statSync(file).size;
    const doc = await io.read(file);
    const textures = doc.getRoot().listTextures();
    let maxSide = 0;
    const formats = new Set<string>();
    for (const t of textures) {
      formats.add(t.getMimeType());
      const size = t.getSize();
      if (size) maxSide = Math.max(maxSide, size[0], size[1]);
      const limit = MAX_TEXTURE_BY_KIND[e.group ?? ""] ?? MAX_TEXTURE;
      if (size && (size[0] > limit || size[1] > limit)) problems.push(`${e.id}: texture ${t.getName() || t.getURI() || "?"} is ${size[0]}×${size[1]} (> ${limit} for ${e.group})`);
    }
    let triangles = 0;
    for (const mesh of doc.getRoot().listMeshes())
      for (const prim of mesh.listPrimitives()) {
        const idx = prim.getIndices();
        const pos = prim.getAttribute("POSITION");
        triangles += Math.floor((idx ? idx.getCount() : pos?.getCount() ?? 0) / 3);
      }
    if (MAX_BYTES[e.id] !== undefined && bytes > MAX_BYTES[e.id]) problems.push(`${e.id}: ${(bytes / 1024 / 1024).toFixed(2)} MB (budget ${(MAX_BYTES[e.id] / 1024 / 1024).toFixed(1)} MB)`);
    if (e.manifest?.bytes !== undefined && e.manifest.bytes !== bytes) problems.push(`${e.id}: file is ${bytes} bytes, manifest says ${e.manifest.bytes}`);
    if (e.manifest?.originalBytes !== undefined && bytes > e.manifest.originalBytes) problems.push(`${e.id}: optimised file (${bytes}) is larger than its source (${e.manifest.originalBytes})`);
    rows.push(
      `${e.id.padEnd(20)} ${(bytes / 1024 / 1024).toFixed(2).padStart(6)} MB · ${String(textures.length).padStart(2)} textures, max ${String(maxSide).padStart(4)} px (${[...formats].map((f) => f.replace("image/", "")).join("/") || "none"}) · ${triangles.toLocaleString("en")} triangles`,
    );
  }
  console.log(rows.join("\n"));
  const total = entries.reduce((n, e) => n + statSync(path.join(ROOT, "public", e.file)).size, 0);
  console.log(`total ${entries.length} models, ${(total / 1024 / 1024).toFixed(1)} MB`);
  if (problems.length) {
    console.log(`PROBLEMS (${problems.length}):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log("OK: manifests match, textures within budget (accessories ≤ 1024 px, others ≤ 2048 px), byte budgets met, every file smaller than its source");
}

void main();
