/** Small, allocation-light vector helpers for the garment generator (isomorphic, no three.js renderer). */
export type V2 = [number, number];
export type V3 = [number, number, number];

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const deg = (d: number) => (d * Math.PI) / 180;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
/** a + b·s */
export const madd = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
};
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mirrorX = (p: V3): V3 => [-p[0], p[1], p[2]];

export const lerp2 = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist2 = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function cubic2(p0: V2, p1: V2, p2: V2, p3: V2, t: number): V2 {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}
export function cubic3(p0: V3, p1: V3, p2: V3, p3: V3, t: number): V3 {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [
    a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
  ];
}

/** Cumulative arc length of a polyline (index 0 = 0). */
export function cumulative(points: readonly V3[]): number[] {
  const out = [0];
  for (let i = 1; i < points.length; i++) out.push(out[i - 1] + dist(points[i - 1], points[i]));
  return out;
}

/** Position at arc length s along a polyline (clamped). */
export function at(points: readonly V3[], cum: readonly number[], s: number): { p: V3; i: number; t: number } {
  const total = cum[cum.length - 1];
  if (s <= 0) return { p: [...points[0]] as V3, i: 0, t: 0 };
  if (s >= total) return { p: [...points[points.length - 1]] as V3, i: points.length - 2, t: 1 };
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= s) lo = mid; else hi = mid;
  }
  const span = cum[hi] - cum[lo];
  const t = span > 1e-12 ? (s - cum[lo]) / span : 0;
  return { p: lerp3(points[lo], points[hi], t), i: lo, t };
}

/** n + 1 points evenly spaced by arc length (endpoints kept exactly). */
export function resample(points: readonly V3[], n: number): V3[] {
  const cum = cumulative(points);
  const total = cum[cum.length - 1];
  const out: V3[] = [];
  for (let k = 0; k <= n; k++) out.push(k === 0 ? [...points[0]] as V3 : k === n ? [...points[points.length - 1]] as V3 : at(points, cum, (total * k) / n).p);
  return out;
}

/** Same as resample, but also interpolates a parallel per-point payload (e.g. 2D front-view coordinates). */
export function resampleWith<T extends number[]>(points: readonly V3[], extra: readonly T[], n: number): { p: V3[]; e: T[] } {
  const cum = cumulative(points);
  const total = cum[cum.length - 1];
  const p: V3[] = [], e: T[] = [];
  for (let k = 0; k <= n; k++) {
    const r = at(points, cum, (total * k) / n);
    p.push(k === n ? [...points[points.length - 1]] as V3 : r.p);
    const a = extra[r.i], b = extra[Math.min(r.i + 1, extra.length - 1)];
    e.push((k === n ? [...extra[extra.length - 1]] : a.map((v, j) => v + (b[j] - v) * r.t)) as T);
  }
  return { p, e };
}

/** Deterministic 32-bit hash (FNV-1a) and a small PRNG (mulberry32) for seeded procedural detail. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
export function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
