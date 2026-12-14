import type { GarmentRegion } from "@/contracts/garment";

/** One region of a generated garment: an indexed triangle list in metres (y-up, front = +z). */
export interface GarmentRegionMesh {
  region: GarmentRegion;
  positions: Float32Array;
  normals: Float32Array;
  /** Pattern-like UVs in METRES (u across the piece, v along the grain). */
  uvs: Float32Array;
  indices: Uint32Array;
}

/** regions === regionsFor(spec): same names, same order. Treat the arrays as read-only (results are memoised). */
export interface GarmentMesh {
  regions: GarmentRegionMesh[];
  bounds: { min: [number, number, number]; max: [number, number, number] };
}

export type FlatView = "front" | "back";
export type FlatDetailKind = "seam" | "stitch" | "fold" | "button" | "zip";

/**
 * A technical flat in centimetres (SVG user units, y down). `regions` are closed paths listed back-to-front (paint in
 * order); each region appears at most once per view (several subpaths for paired parts, e.g. both sleeves). The front
 * view lists every region of the spec; the back view lists the regions visible from behind. `details` are open or
 * closed strokes: "stitch" is topstitching (draw dashed), "fold" a fold or roll line, "button" a closed circle.
 */
export interface FlatDrawing {
  viewBox: string;
  regions: { region: GarmentRegion; d: string }[];
  details: { kind: FlatDetailKind; d: string }[];
}

/** Design measurements in centimetres on the base block (unisex M): not a graded production pattern. */
export interface GarmentMeasurements {
  chest: number;
  hem: number;
  length: number;
  shoulder: number;
  sleeve: number;
  bicep: number;
}
