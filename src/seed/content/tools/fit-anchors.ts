/**
 * Fits every seeded pin onto the real cloth. For each anchored note it reports how far the current pin sits from the
 * part's surface and prints the hint (u, v, inset) that puts it on the visible cloth at the same spot.
 * Run: npx tsx --tsconfig tsconfig.json src/seed/content/tools/fit-anchors.ts. Catalog profile only.
 * OWNER: atelier-product.
 */
import { readFileSync } from "node:fs";
import type { AssetManifest } from "@/contracts/asset";
import { anchorFromHint, seedContent } from "../index";
import { distanceToSurface, loadSurface, surfacePoint, type PartSurface } from "../surface";

type CatalogGarment = { id: string; file: string; manifest: AssetManifest };
const catalog = JSON.parse(readFileSync("public/library/catalog.json", "utf8")) as { garments: CatalogGarment[] };
const surfaces = new Map<string, PartSurface[]>();
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

async function main() {
for (const project of seedContent.projects) {
  const garmentOf = new Map(project.designs.map((d) => [d.key, d.versions[0]?.state.base.assetId]));
  for (const note of project.notes) {
    const hint = note.anchor;
    if (!hint) continue;
    const garment = catalog.garments.find((g) => g.id === garmentOf.get(note.designKey));
    if (!garment) throw new Error(`${note.key}: garment not in the catalog`);
    if (!surfaces.has(garment.id)) surfaces.set(garment.id, await loadSurface(garment.file));
    const all = surfaces.get(garment.id)!;
    const meta = garment.manifest.parts.find((p) => p.id === hint.partId)!;
    const part = all.find((s) => s.materialIndex === meta.materialIndex)!;
    const before = anchorFromHint(hint, garment.manifest).position;
    if (hint.face !== "front" && hint.face !== "back") {
      console.log(`${note.key}: face ${hint.face} not fitted`);
      continue;
    }
    const { min, max } = meta.bounds;
    const face = hint.face;
    const point = surfacePoint(part, face, before[0], before[1]);
    if (!point) {
      console.log(`${note.key}: no cloth of ${meta.name} near the pin; choose another spot`);
      continue;
    }
    // Anything of another part between the viewer and the fitted point hides the pin.
    const hiders = all
      .filter((s) => s !== part)
      .map((s) => ({ s, q: surfacePoint(s, hint.face as "front" | "back", point[0], point[1], 0.006) }))
      .filter(({ q }) => q && Math.hypot(q[0] - point[0], q[1] - point[1]) < 0.012)
      .filter(({ q }) => (hint.face === "front" ? q![2] - point[2] : point[2] - q![2]) > 0.01)
      .map(({ s }) => garment.manifest.parts.find((p) => p.materialIndex === s.materialIndex)?.name);
    const depth = max[2] - min[2];
    const fitted = {
      u: r4(hint.face === "front" ? (point[0] - min[0]) / (max[0] - min[0]) : (max[0] - point[0]) / (max[0] - min[0])),
      v: r4((point[1] - min[1]) / (max[1] - min[1])),
      inset: r4(hint.face === "front" ? (max[2] - point[2]) / depth : (point[2] - min[2]) / depth),
    };
    console.log(
      [
        note.key.padEnd(24),
        `${meta.name}/${hint.face}`.padEnd(18),
        `now ${(distanceToSurface(part, before) * 100).toFixed(1)} cm off the cloth`.padEnd(28),
        `fitted u ${fitted.u} v ${fitted.v} inset ${fitted.inset}`,
        `→ ${(distanceToSurface(part, point) * 100).toFixed(1)} cm`,
        hiders.length ? `HIDDEN behind ${hiders.join(", ")}` : "visible",
      ].join(" | "),
    );
  }
}
}

void main();
