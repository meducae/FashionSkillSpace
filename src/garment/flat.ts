/**
 * Technical flats: front and back views drawn from the SAME curves as the 3D (front-view projection of the block and
 * of each module). Units are centimetres, y down, absolute path commands only (M/L/Z).
 */
import type { GarmentRegion } from "@/contracts/garment";
import type { Block } from "./block";
import { lerp, type V2, type V3 } from "./math";
import type { FlatShape, Scene } from "./scene";
import type { SleevePlan } from "./sleeve";
import type { Grid, TorsoPlan } from "./torso";
import type { FlatDrawing, FlatView } from "./types";

const q2 = (g: Grid) => g.Q;
const colQ = (g: Grid, i: number, from = 0, to = g.Q.length - 1) => g.Q.slice(from, to + 1).map((r) => r[i]);
const mirror = (pts: V2[]): V2[] => pts.map(([x, y]) => [-x, y]);

/** Register the torso outlines (both views). */
export function registerTorsoFlat(scene: Scene, b: Block, t: TorsoPlan, hasLining: boolean, armPaths: ArmPaths | null = null) {
  const s = b.spec;
  for (const view of ["front", "back"] as const) {
    const side = view === "front" ? t.front.L : t.back.L;
    const strip = view === "front" ? t.strips.frontL : t.strips.backL;
    const neckRows = view === "front" ? t.neckRows.front : t.neckRows.back;
    const Q = q2(side), S = q2(strip);
    const cols = Q[0].length - 1, split = Q.length - S.length;
    const last = Q.length - 1;
    // Outer path of the left half: neck end → HPS → SP → armhole → U → side → hem → inner hem corner.
    const neck = colQ(side, 0, 0, neckRows).reverse();
    const ridge = Q[0];
    const arm = colQ(side, cols, 0, split);
    const armLow = S[0].slice(1);
    const sideSeam = colQ(strip, S[0].length - 1, 1);
    const hem = [...[...S[S.length - 1]].reverse().slice(1), ...[...Q[last]].reverse().slice(1)];
    const armhole = armPaths ? armPaths[view] : [...arm, ...armLow];
    const half = [...neck, ...ridge.slice(1), ...armhole.slice(1), ...sideSeam, ...hem];
    const edge = colQ(side, 0, neckRows, last).reverse(); // inner hem corner → neck end
    if (view === "front" && t.opening === "open") {
      scene.shape("body", view, [...half, ...edge.slice(1, -1)], 1);
      scene.shape("body", view, mirror([...half, ...edge.slice(1, -1)]), 1);
    } else if (view === "front" && t.opening === "wrap") {
      // Union of the two fronts: a V neckline where the diagonals cross.
      const diag = t.neckFront; // HPS → wrap point (left half)
      let cross = diag.findIndex((p) => p[0] <= 0);
      if (cross < 1) cross = diag.length - 1;
      const c: V2 = [0, lerp(diag[cross - 1][1], diag[cross][1], diag[cross - 1][0] / Math.max(1e-6, diag[cross - 1][0] - diag[cross][0]))];
      const leftTop = [c, ...[...diag.slice(0, cross)].reverse()]; // crossing → HPS
      const leftRest = [...ridge.slice(1), ...armhole.slice(1), ...sideSeam, ...[...S[S.length - 1]].reverse().slice(1)];
      const hemL = leftRest[leftRest.length - 1];
      const path = [...leftTop, ...leftRest, ...mirror([...leftTop, ...leftRest]).reverse().slice(0, -1)];
      void hemL;
      scene.shape("body", view, path, 1);
      scene.line("seam", view, "body", [c, ...diag.slice(cross), ...colQ(side, 0, neckRows + 1, last)]);
    } else {
      const path = [...half, ...mirror(half).reverse()];
      scene.shape("body", view, path, 1);
    }
    void hasLining;
    // Side panels.
    if (s.panels.side) {
      const panel = [...S[0], ...sideSeam, ...[...S[S.length - 1]].reverse().slice(1), ...colQ(strip, 0, 1).reverse()];
      scene.shape("side-panels", view, panel, 2);
      scene.shape("side-panels", view, mirror(panel), 2);
    }
    // Yoke.
    const yr = view === "front" ? t.yokeRow.front : t.yokeRow.back;
    if (yr > 0) {
      const y = [...ridge, ...colQ(side, cols, 1, yr), ...[...Q[yr]].reverse(), ...colQ(side, 0, 1, yr - 1).reverse()];
      if (view === "back") {
        // One piece across the back: yoke seam L → armhole L → shoulder L → neckline → shoulder R → armhole R → seam R.
        const left = [...Q[yr], ...colQ(side, cols, 0, yr - 1).reverse(), ...[...ridge].reverse().slice(1), ...colQ(side, 0, 1, Math.min(neckRows, yr - 1))];
        scene.shape("yoke", view, [...left, ...mirror(left).reverse()], 2);
        scene.line("stitch", view, "yoke", Q[yr].map(([x, yy]) => [x, yy - 0.004] as V2));
        scene.line("stitch", view, "yoke", mirror(Q[yr]).map(([x, yy]) => [x, yy - 0.004] as V2));
      } else {
        scene.shape("yoke", view, y, 2);
        scene.shape("yoke", view, mirror(y), 2);
      }
    }
    // Side vents: the slit on each side seam with its edge stitching and a bar tack at the top.
    if (t.vent) {
      const vent = colQ(strip, S[0].length - 1, t.vent.fromRow - 1);
      const top = vent[0];
      for (const m of [1, -1]) {
        // The slit reads inside the silhouette stroke: the opening line, its edge stitching and a bar tack.
        scene.line("seam", view, "body", vent.map(([x, y]) => [m * (x - 0.004), y] as V2));
        scene.line("stitch", view, "body", vent.map(([x, y]) => [m * (x - 0.01), y] as V2));
        scene.line("stitch", view, "body", [[m * (top[0] - 0.016), top[1] + 0.004], [m * (top[0] - 0.001), top[1] + 0.004]]);
      }
    }
    // Hem topstitch.
    if (!b.rib) {
      const line = [...S[S.length - 1], ...[...Q[last]].reverse().slice(1)].map(([x, yy]) => [x, yy + 0.02] as V2);
      scene.line("stitch", view, "body", [...line, ...mirror(line).reverse()]);
    }
  }
}

/** Armhole path replacement for the body outline (left side, per view): SP → … → U. */
export interface ArmPaths { front: V2[]; back: V2[] }

/**
 * Sleeve silhouettes from the rings (undisplaced, already kept outside the torso). The sleeve's top edge and the body's
 * armhole use the same ring points, so the two shapes share their boundary exactly. A dropped-shoulder stub belongs to
 * the body: its outline replaces the armhole in the body path. Returns those replacement paths (or null).
 */
export function registerSleeveFlat(scene: Scene, b: Block, sp: SleevePlan): ArmPaths | null {
  const s = b.spec;
  const rings = sp.rings;
  const M = rings[0].length;
  const q = (p: V3) => [p[0], p[1]] as V2;
  const k0 = s.sleeve.length === 0 ? sp.last : sp.seamRing;
  const perpAt = (k: number): V2 => {
    const a = sp.axis(sp.d[k]).a;
    const l = Math.hypot(a[0], a[1]) || 1;
    return [-a[1] / l, a[0] / l];
  };
  /** Indices of the ring's visible half (front: 0..under; back: under..M→0), from the top to the underarm. */
  const halfIdx = (view: FlatView) => view === "front"
    ? Array.from({ length: sp.under + 1 }, (_, i) => i)
    : Array.from({ length: M - sp.under + 1 }, (_, i) => (M - i) % M);
  /** Visible half of ring k from the top down to its inner-most visible point (the rest hides in the armpit). */
  const half = (k: number, view: FlatView): V2[] => {
    const idx = halfIdx(view), perp = perpAt(k), r = rings[k];
    let best = idx.length - 1, lo = Infinity;
    idx.forEach((i, n) => { const d = r[i][0] * perp[0] + r[i][1] * perp[1]; if (d < lo - 1e-6) { lo = d; best = n; } });
    return idx.slice(0, best + 1).map((i) => q(r[i]));
  };
  const extremes = (k: number, view: FlatView) => {
    const perp = perpAt(k);
    let lo = Infinity, hi = -Infinity, il = 0, ih = 0;
    for (const i of halfIdx(view)) {
      const p = rings[k][i];
      const d = p[0] * perp[0] + p[1] * perp[1];
      if (d < lo) { lo = d; il = i; }
      if (d > hi) { hi = d; ih = i; }
    }
    return { inner: il, outer: ih };
  };
  const U = q(rings[0][sp.under]);
  /** The dropped seam's visible half, cut where it comes closest to the underarm point and ending exactly there. */
  const seamHalf = (view: FlatView): V2[] => {
    const h = half(k0, view);
    let best = h.length - 1, bd = Infinity;
    h.forEach((p, i) => { const d = Math.hypot(p[0] - U[0], p[1] - U[1]); if (i > 0 && d < bd) { bd = d; best = i; } });
    return [...h.slice(0, best), U];
  };
  // Grain along the sleeve (left sleeve; the right one mirrors): SVG rotate in degrees, y down.
  const axisDir = sp.axis(Math.min(0.2, sp.end * 0.5)).a;
  const grain = -(Math.atan2(axisDir[0], -axisDir[1]) * 180) / Math.PI;
  const armX = (view: FlatView) => halfIdx(view).map((i) => q(rings[0][i])); // SP → U
  const bodyEdgeX = (y: number, view: FlatView) => {
    if (y <= b.yU) return b.hw(y);
    const arm = armX(view);
    for (let i = 1; i < arm.length; i++) {
      const [x0, y0] = arm[i - 1], [x1, y1] = arm[i];
      if ((y0 - y) * (y1 - y) <= 0 && y0 !== y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    }
    return 0;
  };
  const arm: ArmPaths | null = k0 > 0 ? { front: [], back: [] } : null;
  for (const view of ["front", "back"] as const) {
    if (k0 > 0) {
      const top = rings.slice(0, k0 + 1).map((r) => q(r[sp.top]));
      arm![view] = [...top, ...seamHalf(view).slice(1)];
    }
    if (s.sleeve.length === 0) continue;
    const outer: V2[] = [], inner: V2[] = [];
    for (let k = k0 + 1; k <= sp.last; k++) {
      const e = extremes(k, view);
      outer.push(q(rings[k][e.outer]));
      // Where the sleeve lies against the body (armpit), a flat draws its inner edge on the body's outline
      // (side seam below the underarm, armhole above it); parts hidden behind the body are not drawn.
      const pi = q(rings[k][e.inner]);
      pi[0] = Math.max(pi[0], bodyEdgeX(pi[1], view));
      inner.push(pi);
    }
    const top = k0 > 0 ? seamHalf(view) : half(0, view); // top → underarm (ends exactly at U)
    // The inner edge starts at the underarm point and only goes down from there (no spur above it).
    const innerDown = inner.filter((p) => p[1] < U[1] - 0.003);
    const poly = [top[0], ...outer, ...innerDown.reverse(), ...[...top].reverse().slice(0, -1)];
    scene.shape("sleeves", view, poly, 4, grain);
    scene.shape("sleeves", view, mirror(poly), 4, -grain);
    if (k0 > 0) scene.line("seam", view, "sleeves", top);
    if (s.panels.sleeveStripe) {
      // The stripe runs along the shoulder line (top of every ring).
      const ring = (k: number, i: number) => q(rings[k][(i + M) % M]);
      const left = rings.slice(k0).map((_, j) => ring(k0 + j, sp.top + 1));
      const right = rings.slice(k0).map((_, j) => ring(k0 + j, sp.top - 1));
      const lineTop = rings.slice(k0).map((_, j) => ring(k0 + j, sp.top));
      const stripe = view === "front" ? [...lineTop, ...left.reverse()] : [...lineTop, ...right.reverse()];
      scene.shape("sleeve-stripes", view, stripe, 5, grain);
      scene.shape("sleeve-stripes", view, mirror(stripe), 5, -grain);
    }
  }
  return arm;
}

function centroid(r: V3[]): V2 {
  let x = 0, y = 0;
  for (const p of r) { x += p[0]; y += p[1]; }
  return [x / r.length, y / r.length];
}

/* ------------------------------------------------------------------ */
/* Assemble                                                            */
/* ------------------------------------------------------------------ */

const fmt = (n: number) => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
};

function pathOf(points: V2[], view: FlatView, closed: boolean, top: number) {
  const X = (x: number) => fmt((view === "back" ? -x : x) * 100);
  const Y = (y: number) => fmt((top - y) * 100);
  let pts = points;
  if (closed) {
    // One winding for every closed subpath, so a nonzero fill unions overlapping parts of a region (no holes).
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      const s0 = view === "back" ? -1 : 1;
      a += (s0 * x0) * (-y1) - (s0 * x1) * (-y0);
    }
    if (a < 0) pts = [...pts].reverse();
  }
  let d = "";
  pts.forEach(([x, y], i) => { d += (i === 0 ? "M" : "L") + X(x) + " " + Y(y) + " "; });
  return (closed ? d + "Z" : d.trim());
}

export interface FlatExtras {
  silhouette: string;
  bbox: Record<string, [number, number, number, number]>;
  /** Inside views (inside back neck, the inside of a V, lining glimpses): paint after `regions`, shaded as depth. */
  insides: { region: GarmentRegion; d: string }[];
}

export type FlatRegionPiece = { d: string; transform?: string };
export function assemble(scene: Scene, regionsPresent: readonly GarmentRegion[], view: FlatView, top: number, bounds: [number, number, number, number]): Omit<FlatDrawing, "regions" | "details"> & FlatExtras & {
  regions: { region: GarmentRegion; d: string; pieces: FlatRegionPiece[] }[];
  details: { kind: FlatDrawing["details"][number]["kind"]; d: string; region: GarmentRegion }[];
} {
  const all = scene.shapes.filter((s) => s.view === view && regionsPresent.includes(s.region));
  const shapes = all.filter((s) => !s.inside);
  const insides = all.filter((s) => s.inside).map((s) => ({ region: s.region, d: pathOf(s.points, view, true, top) }));
  const byRegion = new Map<GarmentRegion, FlatShape[]>();
  for (const s of shapes) {
    const list = byRegion.get(s.region) ?? [];
    list.push(s);
    byRegion.set(s.region, list);
  }
  const order = [...byRegion.entries()].map(([region, list]) => ({ region, layer: Math.min(...list.map((l) => l.layer)), list }));
  order.sort((a, b) => a.layer - b.layer || regionsPresent.indexOf(a.region) - regionsPresent.indexOf(b.region));
  const bbox: Record<string, [number, number, number, number]> = {};
  const regions = order.map(({ region, list }) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of list) for (const [x, y] of s.points) {
      const X = (view === "back" ? -x : x) * 100, Y = (top - y) * 100;
      x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y);
    }
    bbox[region] = [fmt(x0), fmt(y0), fmt(x1 - x0), fmt(y1 - y0)].map(Number) as [number, number, number, number];
    const pieces = list.map((s) => {
      const d = pathOf(s.points, view, true, top);
      if (!s.grain) return { d };
      const cx = s.points.reduce((a, p) => a + (view === "back" ? -p[0] : p[0]), 0) / s.points.length * 100;
      const cy = s.points.reduce((a, p) => a + (top - p[1]), 0) / s.points.length * 100;
      const angle = view === "back" ? -s.grain : s.grain;
      return { d, transform: `rotate(${fmt(angle)} ${fmt(cx)} ${fmt(cy)})` };
    });
    return { region, d: pieces.map((p) => p.d).join(" "), pieces };
  });
  const details = scene.lines.filter((l) => l.view === view && regionsPresent.includes(l.region)).map((l) => ({
    kind: l.kind, region: l.region, d: pathOf(l.points, view, !!l.closed, top),
  }));
  const [x0, y0, w, h] = bounds;
  const body = byRegion.get("body") ?? [];
  const silhouette = body.filter((s) => s.layer <= 1.5 && s.layer >= 1).map((s) => pathOf(s.points, view, true, top)).join(" ");
  return { viewBox: `${fmt(x0)} ${fmt(y0)} ${fmt(w)} ${fmt(h)}`, regions, details, silhouette, bbox, insides };
}

/** Shared framing for both views (same scale and box). */
export function flatBounds(scene: Scene, top: number): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of scene.shapes) for (const [x, y] of s.points) {
    for (const X of [x * 100, -x * 100]) { x0 = Math.min(x0, X); x1 = Math.max(x1, X); }
    const Y = (top - y) * 100;
    y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
  }
  const m = 4;
  return [x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m];
}

export const lerpN = lerp;
