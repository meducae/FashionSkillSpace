/**
 * ATELIER parametric garment engine (pure TypeScript, isomorphic: browser and Node).
 *
 *   buildGarment(spec)      → named region meshes (regions === regionsFor(spec), same order), metres, y-up, front +z
 *   garmentToGlb(mesh)      → glTF 2.0 binary, one primitive + one material per region (material name = region)
 *   buildGarmentGlb(spec)   → deterministic: the same spec gives byte-identical bytes
 *   drawFlat(spec, view)    → technical flat (front/back) in cm: closed region paths + typed detail strokes
 *   measurementsFor(spec)   → design measurements in cm
 *   carryOverrides(...)     → moves part overrides between regenerated bases by region name
 *
 * Construction: one body block (unisex M) whose surface is a lift of front-view curves (so flats and 3D share their
 * outlines), pattern-piece grids with UVs in metres, procedural modules attached at known curves (collars, hood,
 * lapels, closures, pockets, hems, cuffs, panels). Folds are deterministic and procedural, not simulated.
 * See docs/decisions.md D-023 and D-garment-*.
 */
import { regionsFor, type GarmentRegion, type GarmentSpec } from "@/contracts/garment";
import type { GarmentAssetDTO } from "@/contracts/garment-api";
import type { PartOverride } from "@/contracts/design-state";
import { Block } from "./block";
import { assemble, flatBounds, registerSleeveFlat, registerTorsoFlat, type FlatExtras, type FlatRegionPiece } from "./flat";
import { garmentToGlb } from "./glb";
import { emitArmholeEdge, emitClosure, emitHemBand, emitLiningAndEdges, emitPockets, emitSleeveEnds, type Ctx } from "./modules";
import { emitNeck } from "./neck";
import { Scene } from "./scene";
import { emitSleeves, planSleeve, SLEEVE_BODY_GIRTH } from "./sleeve";
import { buildTorso, emitTorso } from "./torso";
import type { FlatDrawing, FlatView, GarmentMeasurements, GarmentMesh } from "./types";

export type { FlatDrawing, FlatView, FlatDetailKind, GarmentMesh, GarmentRegionMesh, GarmentMeasurements } from "./types";
export type { FlatExtras, FlatRegionPiece } from "./flat";
export { garmentToGlb, GENERATOR } from "./glb";

interface Built { mesh: GarmentMesh; scene: Scene; top: number }

const cache = new Map<string, Built>();
const CACHE_SIZE = 6;

function build(spec: GarmentSpec): Built {
  const key = JSON.stringify(spec);
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const regions = regionsFor(spec);
  const b = new Block(spec);
  const scene = new Scene();
  const t = buildTorso(b);
  emitTorso(scene, t, b);
  const sleeve = spec.sleeve.length > 0 || b.drop > 0.005 ? planSleeve(b, t) : null;
  const c: Ctx = { scene, b, t, regions: new Set(regions), sleeve, sleeveRings: null };
  let armPaths: ReturnType<typeof registerSleeveFlat> = null;
  if (sleeve) {
    const { rings } = emitSleeves(scene, b, sleeve);
    c.sleeveRings = rings;
    armPaths = registerSleeveFlat(scene, b, sleeve);
    if (spec.sleeve.length > 0) emitSleeveEnds(c, rings);
    else emitArmholeEdge(c, rings);
  } else {
    emitArmholeEdge(c, null);
  }
  emitLiningAndEdges(c);
  emitNeck(c);
  emitClosure(c);
  emitPockets(c);
  emitHemBand(c);
  ensureRegions(c, regions);
  registerTorsoFlat(scene, b, t, regions.includes("lining"), armPaths);
  const mesh = scene.finish(regions);
  const top = b.hps + 0.45;
  const built = { mesh, scene, top };
  cache.set(key, built);
  while (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
  return built;
}

/** Regions the spec requires but no module produced yet (e.g. trim with every edge covered) get a real detail. */
function ensureRegions(c: Ctx, regions: GarmentRegion[]) {
  const { scene, b, t } = c;
  const present = (r: GarmentRegion) => (scene.buffer(r) as unknown as { idx: number[] }).idx.length > 0;
  if (regions.includes("trim") && !present("trim")) pipingAlongFront(c);
  if (regions.includes("lining") && !present("lining")) facings(c);
  void b; void t;
}

/** Piping (a corded trim) along the front edge seams and the hem seam, when binding has no free edge to wrap. */
function pipingAlongFront(c: Ctx) {
  const { scene, b, t } = c;
  const rad = 0.0022;
  const lines: [number, number, number][][] = [];
  const g = t.front.L;
  lines.push(g.P.slice(t.edgeStartRow).map((r) => r[0]));
  lines.push(t.front.R.P.slice(t.edgeStartRow).map((r) => r[0]));
  const hemRow = (grid: typeof g) => grid.P[grid.P.length - 1];
  for (const grid of [t.front.L, t.front.R, t.back.L, t.back.R]) lines.push(hemRow(grid));
  for (const line of lines) {
    if (line.length < 2) continue;
    const rings: [number, number, number][][] = [];
    for (let k = 0; k <= 6; k++) {
      const a = (2 * Math.PI * k) / 6;
      rings.push(line.map((p) => {
        const n = b.normal(p[2] >= 0 ? 1 : -1, p[0], p[1]);
        return [p[0] + n[0] * (rad + rad * Math.cos(a)), p[1] + rad * Math.sin(a), p[2] + n[2] * (rad + rad * Math.cos(a))] as [number, number, number];
      }));
    }
    scene.grid("trim", rings, rings.map((r, k) => r.map((_, i) => [i * 0.01, k * 0.002] as [number, number])), { group: "piping", ref: (p) => [0, p[1], 0], facing: "out" });
    scene.line("seam", line[0][2] >= 0 ? "front" : "back", "trim", line.map((p) => [p[0], p[1]] as [number, number]));
    scene.shape("trim", line[0][2] >= 0 ? "front" : "back", [...line.map((p) => [p[0], p[1] + 0.003] as [number, number]), ...line.map((p) => [p[0], p[1] - 0.003] as [number, number]).reverse()], 7.5);
  }
}

/** Inside facings (front edges and back neck) for garments that are not fully lined. */
function facings(c: Ctx) {
  const { scene, t } = c;
  for (const grid of [t.front.L, t.front.R]) {
    const rows = grid.P.slice(0);
    const strip = rows.map((r) => r.slice(0, 4));
    const inset = strip.map((r) => r.map((p) => [p[0] * 0.985, p[1], p[2] - Math.sign(p[2] || 1) * 0.004] as [number, number, number]));
    scene.grid("lining", inset, inset.map((r, j) => r.map((_, i) => [i * 0.01, j * 0.018] as [number, number])), { group: "facing", ref: (p) => [0, p[1], 0], facing: "in" });
  }
}

export function buildGarment(spec: GarmentSpec): GarmentMesh {
  return build(spec).mesh;
}

export function buildGarmentGlb(spec: GarmentSpec): Uint8Array {
  return garmentToGlb(build(spec).mesh);
}

/**
 * The flat as returned by drawFlat: the contract's FlatDrawing plus additive extras — `silhouette`, `bbox` per region,
 * `insides` (depth shapes painted after the regions), `details[].region`, and `regions[].pieces` (per-piece paths with
 * an optional SVG `transform` for the fabric grain, e.g. along each sleeve; `d` stays the union of the pieces).
 */
export type GarmentFlat = Omit<FlatDrawing, "regions" | "details"> & FlatExtras & {
  regions: { region: GarmentRegion; d: string; pieces: FlatRegionPiece[] }[];
  details: { kind: FlatDrawing["details"][number]["kind"]; d: string; region: GarmentRegion }[];
};

export function drawFlat(spec: GarmentSpec, view: FlatView): GarmentFlat {
  const { scene, top } = build(spec);
  const bounds = flatBounds(scene, top);
  return assemble(scene, regionsFor(spec), view, top, bounds);
}

export function measurementsFor(spec: GarmentSpec): GarmentMeasurements {
  const b = new Block(spec);
  const round = (n: number) => Math.round(n * 10) / 10;
  const sleeveless = spec.sleeve.length === 0;
  return {
    chest: round(96 + spec.body.ease),
    hem: round(spec.hem === "rib" ? b.hemG * 100 : Math.max(spec.body.ease + 96 + spec.body.flare, 78)),
    length: round(spec.body.length),
    shoulder: round((b.sp[0] * 2 + b.drop * 2) * 100),
    sleeve: sleeveless ? 0 : round(spec.sleeve.length),
    bicep: sleeveless ? 0 : round((SLEEVE_BODY_GIRTH + spec.sleeve.width / 100 + b.drop * 0.35) * 100),
  };
}

type RegionMap = GarmentAssetDTO["regions"];
/**
 * Moves DesignState.parts overrides from an old generated base to a new one BY REGION NAME. Overrides for regions that
 * no longer exist are dropped, overrides for ids that are not generated parts are dropped, new regions start bare.
 */
export function carryOverrides(parts: Record<string, PartOverride>, fromRegions: RegionMap, toRegions: RegionMap): Record<string, PartOverride> {
  const out: Record<string, PartOverride> = {};
  for (const [region, fromId] of Object.entries(fromRegions) as [GarmentRegion, string | undefined][]) {
    if (!fromId) continue;
    const override = parts[fromId];
    const toId = toRegions[region];
    if (override && toId) out[toId] = structuredClone(override);
  }
  return out;
}
