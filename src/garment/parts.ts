/**
 * Shared construction helpers for the attached modules: lifting front-view curves onto the shell, sweeping a
 * cross-section profile along a curve, revolving small solids (buttons), and the surface frame of the torso.
 */
import type { GarmentRegion } from "@/contracts/garment";
import type { Block } from "./block";
import { add, cross, cumulative, at, dot, len, lerp, madd, mul, norm, sub, type V2, type V3 } from "./math";
import type { Scene } from "./scene";
import type { Side, TorsoPlan } from "./torso";

/** Displaced shell point and normal at a front-view point (same folds as the torso grids). */
export function shellAt(b: Block, t: TorsoPlan, side: Side, x: number, y: number) {
  const n = b.normal(side, x, y);
  const f = b.foldAmount(side, x, y, t.stiffFront);
  return { p: madd(b.point(side, x, y), n, f), n };
}

/** Resample a 2D polyline uniformly (by 2D arc length) to n + 1 points. */
export function resample2(q: V2[], n: number): V2[] {
  const p = q.map(([x, y]) => [x, y, 0] as V3);
  const cum = cumulative(p);
  const total = cum[cum.length - 1];
  return Array.from({ length: n + 1 }, (_, k) => {
    const r = at(p, cum, (total * k) / n).p;
    return [r[0], r[1]] as V2;
  });
}

/**
 * Sweep a 2D cross-section profile along a 3D curve. For curve point i the profile point (a, c) maps to
 * C_i + a·X_i + c·Y_i. Returns rows = profile points, cols = curve points.
 */
export function sweep(curve: V3[], X: V3[], Y: V3[], profile: V2[]): V3[][] {
  return profile.map(([a, c]) => curve.map((p, i) => add(p, add(mul(X[i], a), mul(Y[i], c)))));
}

export function uvSweep(curve: V3[], profile: V2[]): V2[][] {
  const cum = cumulative(curve);
  const pc = cumulative(profile.map(([a, c]) => [a, c, 0] as V3));
  return profile.map((_, k) => curve.map((_, i) => [cum[i], pc[k]] as V2));
}

/** Close the two ends of a swept open profile with fans (so a band shows a finished end). */
export function capEnds(scene: Scene, region: GarmentRegion, rows: V3[][], group: string) {
  const cols = rows[0].length;
  for (const i of [0, cols - 1]) {
    const ring = rows.map((r) => r[i]);
    const c = mul(ring.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / ring.length);
    const P = [c, ...ring];
    const UV = P.map((p) => [p[0], p[1]] as V2);
    const tris: number[] = [];
    for (let k = 1; k < ring.length; k++) tris.push(0, k, k + 1);
    // Orient away from the band's interior (towards the neighbouring column's opposite side).
    const other = rows.map((r) => r[i === 0 ? 1 : cols - 2]);
    const inward = mul(other.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / other.length);
    const n = cross(sub(ring[0], c), sub(ring[Math.min(1, ring.length - 1)], c));
    const flip = dot(n, sub(c, inward)) < 0;
    const t = flip ? tris.map((_, k) => tris[k - (k % 3) + [0, 2, 1][k % 3]]) : tris;
    scene.mesh(region, P, UV, t, group + ":cap");
  }
}

/** A revolved solid around `axis` at `centre`: profile (radius, height) from the base up. */
export function revolve(scene: Scene, region: GarmentRegion, centre: V3, axis: V3, profile: V2[], segs: number, group: string) {
  const a = norm(axis);
  const ref: V3 = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(a, ref)), v = cross(a, u);
  const P: V3[] = [], UV: V2[] = [];
  for (let k = 0; k < profile.length; k++) {
    for (let s = 0; s <= segs; s++) {
      const th = (2 * Math.PI * s) / segs;
      const [r, h] = profile[k];
      P.push(add(centre, add(mul(a, h), add(mul(u, r * Math.cos(th)), mul(v, r * Math.sin(th))))));
      UV.push([r * th, h + k * 0.001]);
    }
  }
  const tris: number[] = [];
  const W = segs + 1;
  for (let k = 0; k < profile.length - 1; k++) for (let s = 0; s < segs; s++) {
    const p0 = k * W + s, p1 = p0 + 1, p2 = p0 + W, p3 = p2 + 1;
    tris.push(p0, p1, p2, p1, p3, p2);
  }
  // Top cap.
  const top = profile[profile.length - 1];
  const ci = P.length;
  P.push(add(centre, mul(a, top[1]))); UV.push([0, top[1]]);
  const last = (profile.length - 1) * W;
  for (let s = 0; s < segs; s++) tris.push(last + s, last + s + 1, ci);
  // Orientation: outward from the axis line through the centre.
  const test = cross(sub(P[1], P[0]), sub(P[W], P[0]));
  const out = sub(P[0], add(centre, mul(a, profile[0][1])));
  const flip = dot(test, out) < 0;
  const t2 = flip ? tris : tris.map((_, k) => tris[k - (k % 3) + [0, 2, 1][k % 3]]);
  scene.mesh(region, P, UV, t2, group);
}

/** Small closed box (for zip sliders and similar hardware). */
export function box(scene: Scene, region: GarmentRegion, c: V3, ax: V3, ay: V3, az: V3, size: V3, group: string) {
  const P: V3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    P.push(add(c, add(mul(ax, (sx * size[0]) / 2), add(mul(ay, (sy * size[1]) / 2), mul(az, (sz * size[2]) / 2)))));
  }
  // Faces as quads (indices into the 8 corners), split per face so normals stay flat.
  const faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  const VP: V3[] = [], UV: V2[] = [], tris: number[] = [];
  for (const f of faces) {
    const base = VP.length;
    for (const k of f) { VP.push(P[k]); UV.push([P[k][0], P[k][1]]); }
    const n = cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]]));
    const mid = mul(f.reduce((s, k) => add(s, P[k]), [0, 0, 0] as V3), 0.25);
    const out = dot(n, sub(mid, c)) > 0;
    if (out) tris.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else tris.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  scene.mesh(region, VP, UV, tris, group + ":box");
}

/** A local frame on the shell (tangent x along +x, up along the surface, normal out). */
export function surfaceFrame(b: Block, t: TorsoPlan, side: Side, x: number, y: number) {
  const { p, n } = shellAt(b, t, side, x, y);
  const up = norm(madd([0, 1, 0], n, -n[1]));
  const tx = norm(cross(up, n));
  return { p, n, up, tx: side > 0 ? tx : mul(tx, -1) };
}

/** Lift a closed 2D outline onto the shell as a raised panel: returns the panel grid (rows from outline to centre). */
export function liftPatch(b: Block, t: TorsoPlan, side: Side, outline: V2[], raise: number, rings = 6) {
  const c: V2 = [outline.reduce((s, q) => s + q[0], 0) / outline.length, outline.reduce((s, q) => s + q[1], 0) / outline.length];
  const P: V3[][] = [], Q: V2[][] = [];
  for (let k = 0; k <= rings; k++) {
    const f = 1 - k / rings;
    const row: V3[] = [], qr: V2[] = [];
    for (const o of outline) {
      const q: V2 = [lerp(c[0], o[0], f), lerp(c[1], o[1], f)];
      const s = shellAt(b, t, side, q[0], q[1]);
      row.push(madd(s.p, s.n, raise));
      qr.push(q);
    }
    P.push(row); Q.push(qr);
  }
  return { P, Q };
}

export function polyArea(q: V2[]) {
  let a = 0;
  for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length]; a += p[0] * r[1] - r[0] * p[1]; }
  return a / 2;
}

export const ensureLen = (v: V3) => (len(v) > 1e-9 ? v : ([0, 1, 0] as V3));
export { dot };
