/**
 * The real cloth surface of a library garment, for placing seeded pins on the cloth instead of on a bounding box.
 * Node only (reads the GLB from public/). Used by tools/fit-anchors.ts and the catalog-profile content test, never
 * by the app or the importer. OWNER: atelier-product.
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import path from "node:path";

type Vec3 = [number, number, number];

/** World-space vertex positions of one material slot (= one manifest part), as a flat xyz array. */
export interface PartSurface {
  materialIndex: number;
  min: Vec3;
  max: Vec3;
  points: Float32Array;
}

/** Loads a garment GLB (path relative to public/, e.g. "/library/models/shirt-classic/model.glb"). */
export async function loadSurface(file: string, publicDir = path.join(process.cwd(), "public")): Promise<PartSurface[]> {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(path.join(publicDir, file));
  const root = doc.getRoot();
  const materials = root.listMaterials();
  const byMaterial = new Map<number, number[]>();
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const position = prim.getAttribute("POSITION");
      const material = prim.getMaterial();
      if (!position || !material) continue;
      const index = materials.indexOf(material);
      const out = byMaterial.get(index) ?? [];
      const v: number[] = [0, 0, 0];
      for (let i = 0; i < position.getCount(); i++) {
        position.getElement(i, v);
        out.push(
          m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
          m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
          m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
        );
      }
      byMaterial.set(index, out);
    }
  }
  return [...byMaterial.entries()].map(([materialIndex, flat]) => {
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < flat.length; i += 3)
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], flat[i + k]);
        max[k] = Math.max(max[k], flat[i + k]);
      }
    return { materialIndex, min, max, points: Float32Array.from(flat) };
  });
}

/**
 * The visible cloth point nearest to (x, y) seen from the front (+Z) or the back (−Z): among the vertices within
 * `radius` of (x, y) in the picture plane, the one closest to the viewer. Widens the search up to 8 cm; null if the
 * part has no cloth there.
 */
export function surfacePoint(part: PartSurface, face: "front" | "back", x: number, y: number, radius = 0.01): Vec3 | null {
  const p = part.points;
  for (let r = radius; r <= 0.08 + 1e-9; r *= 1.5) {
    let best: Vec3 | null = null;
    for (let i = 0; i < p.length; i += 3) {
      if (Math.hypot(p[i] - x, p[i + 1] - y) > r) continue;
      if (!best || (face === "front" ? p[i + 2] > best[2] : p[i + 2] < best[2])) best = [p[i], p[i + 1], p[i + 2]];
    }
    if (best) return best;
  }
  return null;
}

/** Distance from a point to the nearest vertex of the part (metres). */
export function distanceToSurface(part: PartSurface, q: Vec3): number {
  const p = part.points;
  let d = Infinity;
  for (let i = 0; i < p.length; i += 3) d = Math.min(d, Math.hypot(p[i] - q[0], p[i + 1] - q[1], p[i + 2] - q[2]));
  return d;
}
