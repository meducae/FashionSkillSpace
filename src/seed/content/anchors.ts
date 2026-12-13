/**
 * Converts a seed pin placement (relative to a part's bounding box) into an AnnotationAnchor in base-asset local
 * space. glTF convention: +Y up, the garment faces +Z. The point starts on the face of the part's bounding box and
 * moves `inset` into the box, so a fitted hint (tools/fit-anchors.ts) sits on the real cloth; live pins come from ray hits.
 * Pure. OWNER: atelier-product. Called by the platform seed importer with the imported asset's manifest.
 */
import type { AssetManifest } from "@/contracts/asset";
import type { CameraPose, Vec3 } from "@/contracts/design-state";
import type { AnnotationAnchor } from "@/contracts/viewport";
import type { SeedAnchorHint } from "./types";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const round = (n: number) => Math.round(n * 1e4) / 1e4;

/** Camera distance from the pin when flying back to it, in metres. */
const VIEW_DISTANCE = 1.1;

export function anchorFromHint(hint: SeedAnchorHint, manifest: AssetManifest): AnnotationAnchor {
  const part = manifest.parts.find((p) => p.id === hint.partId);
  if (!part) {
    const known = manifest.parts.map((p) => p.id).join(", ");
    throw new Error(`seed anchor: part "${hint.partId}" is not in the asset manifest (parts: ${known})`);
  }
  const { min, max } = part.bounds;
  const u = clamp01(hint.u);
  const y = lerp(min[1], max[1], clamp01(hint.v));
  const inset = clamp01(hint.inset ?? 0);

  let position: Vec3;
  let normal: Vec3;
  switch (hint.face) {
    case "front": // seen from +Z: left → right is −X → +X
      position = [lerp(min[0], max[0], u), y, lerp(max[2], min[2], inset)];
      normal = [0, 0, 1];
      break;
    case "back": // seen from −Z: left → right is +X → −X
      position = [lerp(max[0], min[0], u), y, lerp(min[2], max[2], inset)];
      normal = [0, 0, -1];
      break;
    case "left": // the −X side, seen from −X: left → right is −Z → +Z
      position = [lerp(min[0], max[0], inset), y, lerp(min[2], max[2], u)];
      normal = [-1, 0, 0];
      break;
    case "right": // the +X side, seen from +X: left → right is +Z → −Z
      position = [lerp(max[0], min[0], inset), y, lerp(max[2], min[2], u)];
      normal = [1, 0, 0];
      break;
  }

  const view: CameraPose = {
    position: [
      round(position[0] + normal[0] * VIEW_DISTANCE),
      round(position[1] + 0.08),
      round(position[2] + normal[2] * VIEW_DISTANCE),
    ],
    target: [round(position[0]), round(position[1]), round(position[2])],
    fov: 35,
  };

  return {
    partId: hint.partId,
    accessoryId: null,
    position: [round(position[0]), round(position[1]), round(position[2])],
    normal,
    view,
  };
}
