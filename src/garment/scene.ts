/**
 * Region buffers and emission helpers: structured grids (pattern pieces), rolled edges, normals.
 * Every piece is emitted into the buffer of its region; normals are recomputed at the end from the final positions
 * and averaged across pieces that share a smoothing group (so seams between panels shade continuously).
 */
import { GARMENT_REGIONS, type GarmentRegion } from "@/contracts/garment";
import { add, cross, dot, len, madd, mul, norm, sub, type V2, type V3 } from "./math";
import type { FlatDetailKind, FlatView, GarmentMesh, GarmentRegionMesh } from "./types";

export interface FlatShape { region: GarmentRegion; view: FlatView; layer: number; points: V2[]; inside?: boolean; /** Fabric grain angle (degrees, SVG rotate) when not vertical, e.g. along a sleeve. */ grain?: number }
export interface FlatLine { kind: FlatDetailKind; view: FlatView; region: GarmentRegion; points: V2[]; closed?: boolean }

class Buffer {
  pos: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  group: number[] = [];
  get count() { return this.pos.length / 3; }
}

export type Facing = "out" | "in";

export class Scene {
  private buffers = new Map<GarmentRegion, Buffer>();
  readonly shapes: FlatShape[] = [];
  readonly lines: FlatLine[] = [];
  private groups = new Map<string, number>();

  buffer(region: GarmentRegion) {
    let b = this.buffers.get(region);
    if (!b) { b = new Buffer(); this.buffers.set(region, b); }
    return b;
  }
  groupId(name: string) {
    let id = this.groups.get(name);
    if (id === undefined) { id = this.groups.size + 1; this.groups.set(name, id); }
    return id;
  }

  /**
   * Emit a structured grid P[row][col] with matching UVs. `ref` is a point (or per-point function) on the inside of the
   * surface; "out" faces point away from it, "in" faces point towards it (linings, facings). Degenerate cells are skipped.
   */
  grid(region: GarmentRegion, P: V3[][], UV: V2[][], opts: { group: string; ref: V3 | ((p: V3, j: number, i: number) => V3); facing?: Facing; wrap?: boolean }) {
    const rows = P.length, cols = P[0]?.length ?? 0;
    if (rows < 2 || cols < 2) return;
    const b = this.buffer(region);
    const g = this.groupId(opts.group);
    const base = b.count;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = P[j][i], t = UV[j][i];
      b.pos.push(p[0], p[1], p[2]); b.uv.push(t[0], t[1]); b.group.push(g);
    }
    const id = (j: number, i: number) => base + j * cols + (i % cols);
    // Orientation from the summed alignment of face normals with the outward hint.
    let score = 0;
    const ref = opts.ref;
    const cells = opts.wrap ? cols : cols - 1;
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cells; i++) {
      const a = P[j][i], c = P[j][(i + 1) % cols], d = P[j + 1][i];
      const n = cross(sub(d, a), sub(c, a));
      const r = typeof ref === "function" ? ref(a, j, i) : ref;
      score += dot(n, sub(a, r));
    }
    const flip = (score < 0) !== (opts.facing === "in");
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cells; i++) {
      const a = id(j, i), c = id(j, i + 1), d = id(j + 1, i), e = id(j + 1, i + 1);
      this.tri(b, a, d, c, flip);
      this.tri(b, c, d, e, flip);
    }
  }

  /** Emit loose triangles (positions + uvs) — small solids such as buttons and zip parts. */
  mesh(region: GarmentRegion, P: V3[], UV: V2[], tris: number[], group: string) {
    const b = this.buffer(region);
    const g = this.groupId(group);
    const base = b.count;
    for (let k = 0; k < P.length; k++) { b.pos.push(...P[k]); b.uv.push(...UV[k]); b.group.push(g); }
    for (let k = 0; k + 2 < tris.length; k += 3) this.tri(b, base + tris[k], base + tris[k + 1], base + tris[k + 2], false);
  }

  private tri(b: Buffer, a: number, c: number, d: number, flip: boolean) {
    const p = b.pos;
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const ux = p[c * 3] - ax, uy = p[c * 3 + 1] - ay, uz = p[c * 3 + 2] - az;
    const vx = p[d * 3] - ax, vy = p[d * 3 + 1] - ay, vz = p[d * 3 + 2] - az;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < 1e-16) return; // degenerate (area < ~1e-8 m²)
    if (flip) b.idx.push(a, d, c); else b.idx.push(a, c, d);
  }

  shape(region: GarmentRegion, view: FlatView, points: V2[], layer = 0, grain?: number) { if (points.length > 2) this.shapes.push({ region, view, layer, points, grain }); }
  /** An inside view (inside back neck, lining glimpse): listed separately so the editor can shade it as depth. */
  inside(region: GarmentRegion, view: FlatView, points: V2[], alsoRegion = false) {
    if (points.length < 3) return;
    this.shapes.push({ region, view, layer: 0, points, inside: true });
    if (alsoRegion) this.shapes.push({ region, view, layer: 0, points });
  }
  line(kind: FlatDetailKind, view: FlatView, region: GarmentRegion, points: V2[], closed = false) {
    if (points.length > 1) this.lines.push({ kind, view, region, points, closed });
  }

  /** Normals from faces, averaged across coincident vertices of the same smoothing group; arrays in region order. */
  finish(regions: readonly GarmentRegion[]): GarmentMesh {
    const normals = new Map<GarmentRegion, Float64Array>();
    for (const [region, b] of this.buffers) {
      const n = new Float64Array(b.pos.length);
      const p = b.pos;
      for (let k = 0; k < b.idx.length; k += 3) {
        const a = b.idx[k] * 3, c = b.idx[k + 1] * 3, d = b.idx[k + 2] * 3;
        const ux = p[c] - p[a], uy = p[c + 1] - p[a + 1], uz = p[c + 2] - p[a + 2];
        const vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const v of [a, c, d]) { n[v] += nx; n[v + 1] += ny; n[v + 2] += nz; }
      }
      normals.set(region, n);
    }
    // Weld normals across pieces (same position, same group).
    const key = (x: number, y: number, z: number, g: number) => `${g}:${Math.round(x * 2e4)}:${Math.round(y * 2e4)}:${Math.round(z * 2e4)}`;
    const sums = new Map<string, [number, number, number]>();
    for (const [region, b] of this.buffers) {
      const n = normals.get(region)!;
      for (let v = 0; v < b.count; v++) {
        const k = key(b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2], b.group[v]);
        const s = sums.get(k);
        if (s) { s[0] += n[v * 3]; s[1] += n[v * 3 + 1]; s[2] += n[v * 3 + 2]; } else sums.set(k, [n[v * 3], n[v * 3 + 1], n[v * 3 + 2]]);
      }
    }
    const out: GarmentRegionMesh[] = [];
    const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (const region of regions) {
      const b = this.buffers.get(region);
      if (!b || !b.idx.length) throw new Error(`garment: region "${region}" produced no geometry`);
      // Compact: keep only referenced vertices.
      const used = new Int32Array(b.count).fill(-1);
      let count = 0;
      for (const i of b.idx) if (used[i] < 0) used[i] = count++;
      const positions = new Float32Array(count * 3), nrm = new Float32Array(count * 3), uvs = new Float32Array(count * 2);
      const indices = new Uint32Array(b.idx.length);
      for (let k = 0; k < b.idx.length; k++) indices[k] = used[b.idx[k]];
      const n = normals.get(region)!;
      for (let v = 0; v < b.count; v++) {
        const o = used[v];
        if (o < 0) continue;
        const x = b.pos[v * 3], y = b.pos[v * 3 + 1], z = b.pos[v * 3 + 2];
        positions[o * 3] = x; positions[o * 3 + 1] = y; positions[o * 3 + 2] = z;
        const s = sums.get(key(x, y, z, b.group[v]))!;
        // Average only with neighbours that roughly agree (keeps folds of an edge roll crisp).
        let nx = n[v * 3], ny = n[v * 3 + 1], nz = n[v * 3 + 2];
        const own = Math.hypot(nx, ny, nz), all = Math.hypot(s[0], s[1], s[2]);
        if (own > 0 && all > 0 && (nx * s[0] + ny * s[1] + nz * s[2]) / (own * all) > 0.5) { nx = s[0]; ny = s[1]; nz = s[2]; }
        let l = Math.hypot(nx, ny, nz);
        if (!(l > 1e-20)) { nx = 0; ny = 1; nz = 0; l = 1; }
        // Normalise in float32 so the stored vector is unit length for validators.
        const fx = Math.fround(nx / l), fy = Math.fround(ny / l), fz = Math.fround(nz / l);
        const fl = Math.hypot(fx, fy, fz);
        nrm[o * 3] = fx / fl; nrm[o * 3 + 1] = fy / fl; nrm[o * 3 + 2] = fz / fl;
        uvs[o * 2] = b.uv[v * 2]; uvs[o * 2 + 1] = b.uv[v * 2 + 1];
        if (x < min[0]) min[0] = x; if (y < min[1]) min[1] = y; if (z < min[2]) min[2] = z;
        if (x > max[0]) max[0] = x; if (y > max[1]) max[1] = y; if (z > max[2]) max[2] = z;
      }
      out.push({ region, positions, normals: nrm, uvs, indices });
    }
    for (const region of this.buffers.keys()) {
      if (!regions.includes(region)) throw new Error(`garment: unexpected region "${region}"`);
    }
    return { regions: out, bounds: { min: min.map(Math.fround) as [number, number, number], max: max.map(Math.fround) as [number, number, number] } };
  }
}

export const REGION_ORDER = GARMENT_REGIONS;

/* ------------------------------------------------------------------ */
/* Edge finishing: a rolled fold from the outer surface to an inner layer */
/* ------------------------------------------------------------------ */

export interface EdgeSample {
  /** Edge point on the outer surface. */
  p: V3;
  /** Outward surface normal at p. */
  n: V3;
  /** Unit tangent to the surface, perpendicular to the edge, pointing INTO the piece (away from the edge). */
  b: V3;
  /** Arc length along the edge (for UVs). */
  s: number;
}

/** Build edge samples from a boundary polyline of a grid and the next row/column inwards. */
export function edgeSamples(edge: V3[], inner: V3[], outward: (p: V3) => V3): EdgeSample[] {
  const out: EdgeSample[] = [];
  let s = 0;
  for (let i = 0; i < edge.length; i++) {
    if (i > 0) s += len(sub(edge[i], edge[i - 1]));
    const prev = edge[Math.max(0, i - 1)], next = edge[Math.min(edge.length - 1, i + 1)];
    const t = norm(sub(next, prev));
    let b = sub(inner[i], edge[i]);
    b = norm(madd(b, t, -dot(b, t)));
    let n = norm(cross(t, b));
    const hint = outward(edge[i]);
    if (dot(n, hint) < 0) n = mul(n, -1);
    out.push({ p: edge[i], n, b, s });
  }
  return out;
}

/**
 * A rolled edge (half circle of radius r curling inwards) followed by an inner strip of `depth` metres
 * (a facing or turned hem allowance). With `inner`, the roll ends on that existing inner layer instead.
 */
export function rollEdge(scene: Scene, region: GarmentRegion, edge: EdgeSample[], opts: {
  r: number; depth: number; group: string; facingRegion?: GarmentRegion; steps?: number; uvOffset?: number;
}) {
  const steps = opts.steps ?? 5;
  const P: V3[][] = [], UV: V2[][] = [];
  const uv0 = opts.uvOffset ?? 0;
  for (let k = 0; k <= steps; k++) {
    const phi = (Math.PI * k) / steps;
    const row: V3[] = [], uv: V2[] = [];
    for (const e of edge) {
      // centre c = p − r·n ; point = c + r(cos φ·n − sin φ·b)
      const c = madd(e.p, e.n, -opts.r);
      row.push(add(c, add(mul(e.n, opts.r * Math.cos(phi)), mul(e.b, -opts.r * Math.sin(phi)))));
      uv.push([e.s, uv0 + opts.r * phi]);
    }
    P.push(row); UV.push(uv);
  }
  // Outward = away from the roll's centre line.
  scene.grid(region, P, UV, { group: opts.group, ref: (_p, _j, i) => madd(edge[i].p, edge[i].n, -opts.r), facing: "out" });
  if (opts.depth > 0) {
    const F: V3[][] = [], FU: V2[][] = [];
    const rows = Math.max(1, Math.round(opts.depth / 0.012));
    for (let k = 0; k <= rows; k++) {
      const d = (opts.depth * k) / rows;
      F.push(edge.map((e) => madd(madd(e.p, e.n, -2 * opts.r), e.b, d)));
      FU.push(edge.map((e) => [e.s, uv0 + opts.r * Math.PI + d] as V2));
    }
    // The inner strip faces the inside of the garment (away from the outer surface).
    scene.grid(opts.facingRegion ?? region, F, FU, { group: opts.group + ":in", ref: (p, _j, i) => madd(p, edge[i].n, 1), facing: "out" });
  }
}
