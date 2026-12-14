/**
 * Torso pattern pieces: front (one piece for pullovers, two fronts for openings), back, and a strip on each side seam
 * (its own region when side panels are on). Each piece is a structured grid whose rows run from the inner edge
 * (neckline / centre front / front edge) to the outer edge (armhole, then the side-panel seam), resampled by 3D arc
 * length. Shared seams (shoulder, side seam, armhole) use identical points, so the shell is watertight.
 */
import type { GarmentRegion } from "@/contracts/garment";
import { Block } from "./block";
import { add, clamp, cubic2, cumulative, at, lerp, madd, mirrorX, norm, resampleWith, smoothstep, sub, type V2, type V3 } from "./math";
import type { Scene } from "./scene";

export type Side = 1 | -1;
export type Opening = "pullover" | "zip" | "buttons" | "wrap" | "open";

export interface Grid {
  /** World positions (displaced), rows × cols. */
  P: V3[][];
  /** Undisplaced front-view coordinates (x, y) per point. */
  Q: V2[][];
  UV: V2[][];
  side: Side;
  /** −1 for the wearer's right half (x ≤ 0), +1 for the left half. */
  half: Side;
}

export interface TorsoPlan {
  opening: Opening;
  /** Edge x of the front edge (world) for the top front (+x half) at height y, below the neckline. */
  frontEdgeX: (y: number) => number;
  /** Front neckline (left half, front view) from HPS to the centre/edge; back neckline from HPS to CB. */
  neckFront: V2[];
  neckBack: V2[];
  /** Armhole ring of the left (+x) side, closed loop starting at the shoulder point, front half first. */
  armhole: V3[];
  /** Index of the underarm point in `armhole`. */
  armholeU: number;
  front: { L: Grid; R: Grid };
  back: { L: Grid; R: Grid };
  strips: { frontL: Grid; frontR: Grid; backL: Grid; backR: Grid };
  /** Row index (in front/back grids) of the first row below the yoke (0 when no yoke). */
  yokeRow: { front: number; back: number };
  /** Rows of the front grids that belong to the neckline (inner endpoints on the neckline), by half. */
  neckRows: { front: number; back: number };
  /** Inner-edge row index where the front edge (opening) starts. */
  edgeStartRow: number;
  shellHem: (x: number) => number;
  /** Side vents (hem "split"): first strip row inside the vent and the vent's height (m); null without vents. */
  vent: { fromRow: number; height: number } | null;
  lined: boolean;
  edgeR: number;
  stiffFront: boolean;
}

/* ------------------------------------------------------------------ */
/* Front-view curves                                                   */
/* ------------------------------------------------------------------ */

function frontDrop(b: Block): number {
  const s = b.spec;
  switch (s.neckline) {
    case "crew": return 0.085;
    case "v-neck": return s.type === "vest" ? 0.25 : 0.19;
    case "stand": return 0.072;
    case "shirt-collar": return 0.074;
    case "hood": return 0.092;
    case "collarless": return s.type === "vest" ? 0.12 : 0.1;
    case "lapel": return s.type === "coat" ? 0.3 : s.type === "vest" ? 0.26 : 0.27;
  }
}

export function openingOf(b: Block): Opening {
  const s = b.spec;
  if (s.closure === "zip") return "zip";
  if (s.closure === "buttons") return "buttons";
  if (s.closure === "wrap") return "wrap";
  return s.type === "tshirt" || s.type === "hoodie" || s.type === "shirt" ? "pullover" : "open";
}

const ZIP_TEETH = 0.0042, ZIP_TAPE = 0.0075;
export const zipHalf = ZIP_TEETH + ZIP_TAPE;
export function buttonExt(b: Block) { return b.spec.type === "coat" ? 0.03 : b.spec.type === "shirt" ? 0.0165 : 0.02; }
export function wrapWidth(b: Block) { return 0.085 + 0.0015 * b.ease; }

/** The inner edge of a front half in its own frame (x may go below 0 = past the centre front). */
function frontInner(b: Block, opening: Opening, role: "top" | "under" | "sym"): { pts: V2[]; neckEnd: number; edgeX: (y: number) => number } {
  const s = b.spec, hps = b.hps, nx = b.neckX;
  const hem = b.hemCB;
  let edgeX: (y: number) => number;
  let neck: V2[] = [];
  const drop = frontDrop(b);
  const ext = buttonExt(b);
  if (opening === "wrap") {
    const w = wrapWidth(b), yw = Math.min(1.08, hps - 0.3);
    // The neckline IS the wrap edge: a long, slightly convex diagonal to the waist.
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      neck.push([lerp(nx, -w, t) + 0.018 * Math.sin(Math.PI * t), lerp(hps, yw, Math.pow(t, 1.05))]);
    }
    edgeX = () => -w;
    return { pts: [...neck, ...edgeLine(-w, () => -w, yw, hem)], neckEnd: neck.length - 1, edgeX };
  }
  let x0 = 0;
  if (opening === "zip") x0 = zipHalf;
  else if (opening === "buttons") x0 = role === "top" ? ext : -ext;
  else if (opening === "open") x0 = 0.004 + (s.type === "chapan" ? 0.01 : 0);
  const gapAt = (y: number) => {
    if (opening !== "open") return x0;
    const t = clamp((hps - drop - y) / Math.max(0.1, hps - drop - hem), 0, 1);
    return x0 + t * (s.type === "chapan" ? 0.05 : 0.025);
  };
  edgeX = gapAt;
  const yEnd = hps - drop;
  const xEnd = gapAt(yEnd);
  if (s.neckline === "v-neck" || s.neckline === "lapel") {
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const bow = s.neckline === "lapel" ? 0.004 : 0.01;
      neck.push([lerp(nx + (s.neckline === "lapel" ? 0.004 : 0), xEnd, t) + bow * Math.sin(Math.PI * t), hps - drop * t]);
    }
  } else {
    for (let k = 0; k <= 24; k++) {
      const th = (Math.PI / 2) * (k / 24);
      neck.push([xEnd + (nx - xEnd) * Math.cos(th), hps - drop * Math.sin(th)]);
    }
  }
  return { pts: [...neck, ...edgeLine(xEnd, gapAt, yEnd, hem)], neckEnd: neck.length - 1, edgeX };
}

function edgeLine(_x0: number, xAt: (y: number) => number, yTop: number, yBottom: number): V2[] {
  const out: V2[] = [];
  const n = Math.max(2, Math.ceil((yTop - yBottom) / 0.01));
  for (let k = 1; k <= n; k++) {
    const y = lerp(yTop, yBottom - 0.15, k / n);
    out.push([xAt(y), y]);
  }
  return out;
}

function backInner(b: Block): { pts: V2[]; neckEnd: number } {
  const neck: V2[] = [];
  const drop = b.spec.neckline === "hood" ? 0.026 : 0.022;
  for (let k = 0; k <= 16; k++) {
    const th = (Math.PI / 2) * (k / 16);
    neck.push([b.neckX * Math.cos(th), b.hps - drop * Math.sin(th)]);
  }
  return { pts: [...neck, ...edgeLine(0, () => 0, b.hps - drop, b.hemCB)], neckEnd: neck.length - 1 };
}

/** Armhole in the front view, shoulder point → underarm. */
function armholeCurve(b: Block, side: Side): V2[] {
  const [sx, sy] = b.sp;
  const H = sy - b.yU;
  const scoop = side > 0 ? 0.024 : 0.015;
  const pts: V2[] = [];
  for (let k = 0; k <= 120; k++) {
    pts.push(cubic2([sx, sy], [sx - 0.006, sy - 0.42 * H], [b.aU - scoop, b.yU + 0.17 * H], [b.aU, b.yU], k / 120));
  }
  return pts;
}

/* ------------------------------------------------------------------ */
/* Polylines lifted onto the surface                                   */
/* ------------------------------------------------------------------ */

interface Lifted { p: V3[]; q: V2[]; cum: number[] }
function lift(b: Block, side: Side, q: V2[]): Lifted {
  const p = q.map(([x, y]) => b.point(side, x, y));
  return { p, q, cum: cumulative(p) };
}
function qAt(l: Lifted, s: number): V2 {
  const r = at(l.p, l.cum, s);
  const a = l.q[r.i], c = l.q[Math.min(r.i + 1, l.q.length - 1)];
  return [lerp(a[0], c[0], r.t), lerp(a[1], c[1], r.t)];
}
/** Clip a lifted polyline where it crosses the hem curve (descending). */
function clipToHem(l: Lifted, hem: (x: number) => number): number {
  for (let i = 1; i < l.q.length; i++) {
    const [x1, y1] = l.q[i];
    if (y1 <= hem(x1)) {
      const [x0, y0] = l.q[i - 1];
      const d0 = y0 - hem(x0), d1 = y1 - hem(x1);
      const t = d0 / Math.max(1e-9, d0 - d1);
      return lerp(l.cum[i - 1], l.cum[i], clamp(t, 0, 1));
    }
  }
  return l.cum[l.cum.length - 1];
}

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */

function row(b: Block, side: Side, I: V2, O: V2, wTop: number, wHem: number, n: number, hem: (x: number) => number) {
  const gI = b.gammaOf(I[0], I[1]), gO = b.gammaOf(O[0], O[1]);
  const dTopI = b.ridge(I[0]) - I[1], dTopO = b.ridge(O[0]) - O[1];
  const dHemI = I[1] - hem(I[0]), dHemO = O[1] - hem(O[0]);
  const P: V3[] = [], Q: V2[] = [];
  const dense = 44;
  for (let k = 0; k <= dense; k++) {
    const s = k / dense;
    if (k === 0 || k === dense) {
      const e = k === 0 ? I : O;
      Q.push([e[0], e[1]]); P.push(b.point(side, e[0], e[1]));
      continue;
    }
    const g = lerp(gI, gO, s);
    const yLin = lerp(I[1], O[1], s);
    let y = yLin, x = b.xOf(g, y);
    for (let it = 0; it < 3; it++) {
      const yTop = b.ridge(x) - lerp(dTopI, dTopO, s);
      const yHem = hem(x) + lerp(dHemI, dHemO, s);
      y = yLin + wTop * (yTop - yLin) + wHem * (yHem - yLin);
      x = b.xOf(g, y);
    }
    Q.push([x, y]); P.push(b.point(side, x, y));
  }
  const r = resampleWith(P, Q, n);
  return { p: r.p, q: r.e as V2[] };
}

/* ------------------------------------------------------------------ */
/* Piece construction                                                  */
/* ------------------------------------------------------------------ */

interface HalfInput {
  side: Side;
  inner: V2[];
  neckEnd: number;
  /** Key rows at these 3D arc lengths from the top (along inner, along outer), e.g. a yoke line. A `straight` key row
   *  is a straight line in the front view (a back yoke seam); others follow the shoulder line. */
  keys: { inner: number; outer: number; straight?: boolean }[];
}

interface HalfOut {
  piece: { P: V3[][]; Q: V2[][] };
  strip: { P: V3[][]; Q: V2[][] };
  /** Row index of the underarm split (first lower row) in piece. */
  split: number;
  keyRows: number[];
  neckRows: number;
}

interface Shared {
  armFront: Lifted; armBack: Lifted;
  /** Arc length along each armhole where the strip begins (A). */
  aFront: number; aBack: number;
  seamFront: Lifted; seamBack: Lifted;
  side: V3[]; sideQ: V2[];
  ridge: { p: V3[]; q: V2[] };
  rowStep: number; rowsLower: number; cols: number; stripCols: number;
  hem: (x: number) => number;
}

function buildHalf(b: Block, sh: Shared, h: HalfInput): HalfOut {
  const side = h.side;
  const arm = side > 0 ? sh.armFront : sh.armBack;
  const aS = side > 0 ? sh.aFront : sh.aBack;
  const seam = side > 0 ? sh.seamFront : sh.seamBack;
  const inner = lift(b, side, h.inner);
  const A = qAt(arm, aS);
  // Inner split: the inner-edge point at the height of A.
  let sSplit = inner.cum[inner.cum.length - 1];
  for (let i = 1; i < inner.q.length; i++) {
    if (inner.q[i][1] <= A[1]) {
      const y0 = inner.q[i - 1][1], y1 = inner.q[i][1];
      sSplit = lerp(inner.cum[i - 1], inner.cum[i], clamp((y0 - A[1]) / Math.max(1e-9, y0 - y1), 0, 1));
      break;
    }
  }
  const innerEnd = clipToHem(inner, sh.hem);
  const seamEnd = clipToHem(seam, sh.hem);
  const neckLen = inner.cum[h.neckEnd];
  // Upper-zone stops (top → underarm row): key rows (yoke) and the neckline corner get exact rows.
  type Stop = { i: number; o: number; key: boolean };
  const stops: Stop[] = [{ i: 0, o: 0, key: false }, ...h.keys.map((k) => ({ i: k.inner, o: k.outer, key: true })), { i: sSplit, o: aS, key: false }];
  if (neckLen > 0.004 && neckLen < sSplit - 0.004) {
    const z = stops.findIndex((s, k) => k < stops.length - 1 && s.i <= neckLen && stops[k + 1].i >= neckLen);
    if (z >= 0) {
      const a = stops[z], c = stops[z + 1];
      if (neckLen - a.i < 0.006 && z > 0) a.i = neckLen;
      else if (c.i - neckLen < 0.006 && z + 1 < stops.length - 1) c.i = neckLen;
      else stops.splice(z + 1, 0, { i: neckLen, o: lerp(a.o, c.o, (neckLen - a.i) / Math.max(1e-9, c.i - a.i)), key: false });
    }
  }
  const upper: [number, number][] = [];
  const keyRows: number[] = [];
  for (let z = 0; z < stops.length - 1; z++) {
    const di = stops[z + 1].i - stops[z].i, dout = stops[z + 1].o - stops[z].o;
    const n = Math.max(1, Math.round(Math.max(di * 0.85, dout) / sh.rowStep));
    for (let k = z === 0 ? 0 : 1; k <= n; k++) {
      upper.push([lerp(stops[z].i, stops[z + 1].i, k / n), lerp(stops[z].o, stops[z + 1].o, k / n)]);
    }
    if (stops[z + 1].key) keyRows.push(upper.length - 1);
  }
  const split = upper.length - 1;
  const P: V3[][] = [], Q: V2[][] = [];
  let neckRows = 0;
  for (let j = 0; j < upper.length; j++) {
    const [si, so] = upper[j];
    if (si <= neckLen + 1e-6) neckRows = j;
    if (j === 0) {
      P.push(sh.ridge.p.map((p) => [...p] as V3)); Q.push(sh.ridge.q.map((q) => [...q] as V2));
      continue;
    }
    const I = qAt(inner, si), O = qAt(arm, so);
    let wTop = 1 - smoothstep(0, 0.75, so / aS);
    for (const k of h.keys) if (k.straight) wTop *= so >= k.outer - 1e-6 ? 0 : 1 - so / k.outer;
    const r = row(b, side, I, O, wTop, 0, sh.cols, sh.hem);
    P.push(r.p); Q.push(r.q);
  }
  // Lower zone: split → hem.
  const stripP: V3[][] = [], stripQ: V2[][] = [];
  // Strip top row: armhole from A to U.
  {
    const pts: V3[] = [], qs: V2[] = [];
    const end = arm.cum[arm.cum.length - 1];
    for (let k = 0; k <= 16; k++) {
      const s = lerp(aS, end, k / 16);
      const r = at(arm.p, arm.cum, s);
      pts.push(r.p);
      qs.push(qAt(arm, s));
    }
    const r = resampleWith(pts, qs, sh.stripCols);
    stripP.push(r.p); stripQ.push(r.e as V2[]);
  }
  // Lower zone: same row count front and back (they share the side seam); a deep neckline's corner gets an exact row.
  const NL = sh.rowsLower;
  let kc = -1;
  if (neckLen > sSplit + 0.004 && neckLen < innerEnd - 0.02) kc = clamp(Math.round((NL * (neckLen - sSplit)) / (innerEnd - sSplit)), 1, NL - 1);
  const innerAt = (k: number) => kc < 0 ? lerp(sSplit, innerEnd, k / NL) : k <= kc ? lerp(sSplit, neckLen, k / kc) : lerp(neckLen, innerEnd, (k - kc) / (NL - kc));
  for (let k = 1; k <= sh.rowsLower; k++) {
    const t = k / sh.rowsLower;
    const I = qAt(inner, innerAt(k));
    if (innerAt(k) <= neckLen + 1e-6) neckRows = split + k;
    const O = qAt(seam, lerp(0, seamEnd, t));
    const wHem = smoothstep(0.35, 1, t);
    const r = row(b, side, I, O, 0, wHem, sh.cols, sh.hem);
    P.push(r.p); Q.push(r.q);
    // Strip row: seam point → side seam point (shared side seam samples).
    const S = sh.sideQ[k];
    const gA = b.gammaOf(O[0], O[1]);
    const ps: V3[] = [], qs: V2[] = [];
    for (let m = 0; m <= 10; m++) {
      const s = m / 10;
      if (m === 10) { ps.push([...sh.side[k]] as V3); qs.push([...S] as V2); continue; }
      const g = lerp(gA, Math.PI / 2, s);
      let y = lerp(O[1], S[1], s), x = b.xOf(g, y);
      const dI = O[1] - sh.hem(O[0]), dO = S[1] - sh.hem(S[0]);
      for (let it = 0; it < 2; it++) {
        const yH = sh.hem(x) + lerp(dI, dO, s);
        y = lerp(lerp(O[1], S[1], s), yH, wHem);
        x = b.xOf(g, y);
      }
      if (m === 0) { x = O[0]; y = O[1]; }
      ps.push(b.point(side, x, y)); qs.push([x, y]);
    }
    const rs = resampleWith(ps, qs, sh.stripCols);
    rs.p[0] = [...P[P.length - 1][sh.cols]] as V3; rs.e[0] = [...Q[Q.length - 1][sh.cols]] as V2;
    stripP.push(rs.p); stripQ.push(rs.e as V2[]);
  }
  // The strip's first column must equal the piece's last column (rows split..end).
  stripP[0][0] = [...P[split][sh.cols]] as V3; stripQ[0][0] = [...Q[split][sh.cols]] as V2;
  return { piece: { P, Q }, strip: { P: stripP, Q: stripQ }, split, keyRows, neckRows };
}

/* ------------------------------------------------------------------ */
/* UVs (metres): u across from the centre line, v up from the hem      */
/* ------------------------------------------------------------------ */

const V_REF = 1.6;
function surfaceArcX(b: Block, side: Side, x: number, y: number) {
  // Arc length along the surface from x = 0 to x at height y (signed).
  const n = 10;
  let s = 0, prev = b.point(side, 0, y);
  for (let k = 1; k <= n; k++) {
    const p = b.point(side, (x * k) / n, y);
    s += Math.hypot(p[0] - prev[0], p[2] - prev[2]);
    prev = p;
  }
  return Math.sign(x) * s;
}

function pieceUV(b: Block, side: Side, P: V3[][], Q: V2[][], uStart?: number[]): V2[][] {
  const rows = P.length, cols = P[0].length;
  const U: number[][] = [], V: number[][] = [];
  for (let j = 0; j < rows; j++) {
    const u: number[] = [uStart ? uStart[j] : surfaceArcX(b, side, Q[j][0][0], Q[j][0][1])];
    for (let i = 1; i < cols; i++) u.push(u[i - 1] + Math.hypot(P[j][i][0] - P[j][i - 1][0], P[j][i][1] - P[j][i - 1][1], P[j][i][2] - P[j][i - 1][2]));
    U.push(u);
  }
  for (let j = 0; j < rows; j++) V.push(new Array(cols).fill(0));
  for (let i = 0; i < cols; i++) {
    let s = 0;
    V[rows - 1][i] = V_REF;
    for (let j = rows - 2; j >= 0; j--) {
      s += Math.hypot(P[j][i][0] - P[j + 1][i][0], P[j][i][1] - P[j + 1][i][1], P[j][i][2] - P[j + 1][i][2]);
      V[j][i] = V_REF - s;
    }
  }
  // Back pieces read left-to-right from behind.
  const sign = side > 0 ? 1 : -1;
  return U.map((u, j) => u.map((x, i) => [sign * x, V[j][i]] as V2));
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */

export function buildTorso(b: Block): TorsoPlan {
  const s = b.spec;
  const opening = openingOf(b);
  const shellHem = (x: number) => b.hemY(x) + (b.rib ? b.ribH - 0.008 : 0);
  const big = s.type === "coat" || s.type === "chapan";
  const edgeR = big ? 0.0036 : s.type === "jacket" || s.type === "hoodie" || s.type === "vest" ? 0.003 : 0.0024;
  // Armholes and the strip boundary (A): γ = π/2 − δ, δ chosen for ~5 cm of strip on each side at the underarm.
  const armF = armholeCurve(b, 1), armB = armholeCurve(b, -1);
  const armFront = lift(b, 1, armF), armBack = lift(b, -1, armB);
  const delta = (() => {
    const y = b.yU - 0.03;
    let arc = 0, prev = b.point(1, b.xOf(Math.PI / 2, y), y);
    for (let k = 1; k <= 200; k++) {
      const g = Math.PI / 2 - (k / 200) * 0.9;
      const p = b.point(1, b.xOf(g, y), y);
      arc += Math.hypot(p[0] - prev[0], p[2] - prev[2]);
      prev = p;
      if (arc >= 0.05) return Math.PI / 2 - g;
    }
    return 0.5;
  })();
  const gA = Math.PI / 2 - delta;
  const findA = (arm: Lifted, side: Side) => {
    for (let i = 1; i < arm.q.length; i++) {
      if (b.gammaOf(arm.q[i][0], arm.q[i][1]) >= gA) {
        const g0 = b.gammaOf(arm.q[i - 1][0], arm.q[i - 1][1]), g1 = b.gammaOf(arm.q[i][0], arm.q[i][1]);
        return lerp(arm.cum[i - 1], arm.cum[i], clamp((gA - g0) / Math.max(1e-9, g1 - g0), 0, 1));
      }
    }
    void side;
    return arm.cum[arm.cum.length - 1] * 0.92;
  };
  const aFront = findA(armFront, 1), aBack = findA(armBack, -1);
  const seamLine = (side: Side, A: V2) => {
    const q: V2[] = [];
    for (let k = 0; k <= 160; k++) {
      const y = lerp(A[1], b.hemCB - 0.15, k / 160);
      q.push([k === 0 ? A[0] : b.xOf(gA, y), y]);
    }
    return lift(b, side, q);
  };
  const seamFront = seamLine(1, qAt(armFront, aFront)), seamBack = seamLine(-1, qAt(armBack, aBack));
  // Side seam: from the underarm to the hem, shared by front and back strips.
  const sideLine = lift(b, 1, Array.from({ length: 161 }, (_, k) => {
    const y = lerp(b.yU, b.hemCB - 0.15, k / 160);
    return [b.hw(y), y] as V2;
  }));
  const sideEnd = clipToHem(sideLine, shellHem);
  const lowerLen = sideEnd;
  const rowsLower = Math.max(6, Math.ceil(lowerLen / 0.018));
  const sideP: V3[] = [], sideQ: V2[] = [];
  for (let k = 0; k <= rowsLower; k++) {
    const q = qAt(sideLine, (sideEnd * k) / rowsLower);
    sideQ.push(q); sideP.push([q[0], q[1], 0]);
  }
  // Ridge (shoulder seam) HPS → SP.
  const ridgeQ: V2[] = [], ridgeP: V3[] = [];
  const cols = 18, stripCols = 5;
  for (let i = 0; i <= cols; i++) {
    const x = lerp(b.neckX, b.sp[0], i / cols);
    ridgeQ.push([x, b.ridge(x)]); ridgeP.push([x, b.ridge(x), b.zSeam]);
  }
  ridgeP[cols] = [b.sp[0], b.sp[1], b.zSeam]; ridgeQ[cols] = [b.sp[0], b.sp[1]];
  const sh: Shared = {
    armFront, armBack, aFront, aBack, seamFront, seamBack, side: sideP, sideQ,
    ridge: { p: ridgeP, q: ridgeQ }, rowStep: 0.0145, rowsLower, cols, stripCols, hem: shellHem,
  };
  // Snap shared endpoints exactly onto the lifted curves.
  armFront.p[0] = [...ridgeP[cols]] as V3; armBack.p[0] = [...ridgeP[cols]] as V3;
  const U = armFront.p[armFront.p.length - 1];
  armBack.p[armBack.p.length - 1] = [...U] as V3;
  sideP[0] = [...U] as V3; sideQ[0] = [...armFront.q[armFront.q.length - 1]] as V2;
  for (let k = 1; k <= rowsLower; k++) sideP[k] = b.point(1, sideQ[k][0], sideQ[k][1]);
  for (let k = 1; k <= rowsLower; k++) sideP[k][2] = 0.5 * (b.zAt(1, sideQ[k][0], sideQ[k][1]) + b.zAt(-1, sideQ[k][0], sideQ[k][1]));

  // Key rows (yoke).
  const yoke = s.panels.yoke;
  const fKeys = yoke ? [{ inner: 0.032, outer: 0.032 }] : [];
  const backIn = backInner(b);
  let bKeys: { inner: number; outer: number; straight?: boolean }[] = [];
  if (yoke) {
    const yY = b.hps - 0.1;
    const inner = lift(b, -1, backIn.pts);
    let si = 0;
    for (let i = 1; i < inner.q.length; i++) if (inner.q[i][1] <= yY) { si = inner.cum[i]; break; }
    let so = 0;
    for (let i = 1; i < armBack.q.length; i++) if (armBack.q[i][1] <= yY - 0.004) { so = armBack.cum[i]; break; }
    bKeys = [{ inner: si, outer: Math.min(so, aBack * 0.8), straight: true }];
  }

  // Front halves.
  const sym = opening === "pullover" || opening === "zip" || opening === "open";
  const fTop = frontInner(b, opening, sym ? "sym" : "top");
  const fUnder = sym ? fTop : frontInner(b, opening, "under");
  const halfFL = buildHalf(b, sh, { side: 1, inner: fTop.pts, neckEnd: fTop.neckEnd, keys: fKeys });
  const halfFR = sym ? halfFL : buildHalf(b, sh, { side: 1, inner: fUnder.pts, neckEnd: fUnder.neckEnd, keys: fKeys });
  const halfB = buildHalf(b, sh, { side: -1, inner: backIn.pts, neckEnd: backIn.neckEnd, keys: bKeys });

  // Lining and stiff fronts change how folds are applied.
  const stiffFront = opening !== "pullover" || s.neckline === "v-neck";
  const lined = (s.type === "jacket" || s.type === "coat" || s.type === "chapan" || s.type === "vest") && s.closure !== "none";

  const fold = (side: Side, p: V3, q: V2): V3 => {
    const a = b.foldAmount(side, q[0], q[1], stiffFront);
    if (a === 0) return p;
    return madd(p, b.normal(side, q[0], q[1]), a);
  };
  const toGrid = (half: HalfOut["piece"], side: Side, mirror: boolean, under: ((q: V2) => number) | null, uv: V2[][]): Grid => {
    const P = half.P.map((r, j) => r.map((p, i) => {
      const q = half.Q[j][i];
      const qw: V2 = mirror ? [-q[0], q[1]] : q;
      let pw: V3 = mirror ? mirrorX(p) : [...p] as V3;
      pw = fold(side, pw, qw);
      if (under) {
        const off = under(qw);
        if (off > 0) pw = madd(pw, b.normal(side, qw[0], qw[1]), -off);
      }
      return pw;
    }));
    const Q = half.Q.map((r) => r.map((q) => (mirror ? [-q[0], q[1]] : [...q]) as V2));
    const UV = mirror ? uv.map((r) => r.map(([u, v]) => [-u, v] as V2)) : uv;
    return { P, Q, UV, side, half: mirror ? -1 : 1 };
  };
  const uvFL = pieceUV(b, 1, halfFL.piece.P, halfFL.piece.Q);
  const uvFR = sym ? uvFL : pieceUV(b, 1, halfFR.piece.P, halfFR.piece.Q);
  const uvB = pieceUV(b, -1, halfB.piece.P, halfB.piece.Q);
  const panels = s.panels.side;
  const stripUV = (piece: HalfOut, pieceUv: V2[][], side: Side) => {
    const rows = piece.strip.P.length;
    const start: number[] = [];
    for (let j = 0; j < rows; j++) start.push(pieceUv[piece.split + j][pieceUv[0].length - 1][0] * (side > 0 ? 1 : -1));
    const uv = pieceUV(b, side, piece.strip.P, piece.strip.Q, start);
    if (!panels) return uv;
    // Side panel: u = 0 on the side seam, continuous across front and back.
    return uv.map((r) => r.map(([u, v]) => [(u - r[r.length - 1][0]) * (side > 0 ? 1 : -1), v] as V2));
  };
  // Under-front offset where the top front covers it.
  const topEdgeAt = (y: number) => {
    for (let i = 1; i < fTop.pts.length; i++) if (fTop.pts[i][1] <= y) return fTop.pts[i][0];
    return fTop.pts[fTop.pts.length - 1][0];
  };
  const underOff = sym ? null : (q: V2) => 0.0068 * smoothstep(topEdgeAt(q[1]) - 0.035, topEdgeAt(q[1]) - 0.008, q[0]);

  const front = {
    L: toGrid(halfFL.piece, 1, false, null, uvFL),
    R: toGrid(halfFR.piece, 1, true, underOff, uvFR),
  };
  const back = { L: toGrid(halfB.piece, -1, false, null, uvB), R: toGrid(halfB.piece, -1, true, null, uvB) };
  const strips = {
    frontL: toGrid(halfFL.strip, 1, false, null, stripUV(halfFL, uvFL, 1)),
    frontR: toGrid(halfFR.strip, 1, true, null, stripUV(halfFR, uvFR, 1)),
    backL: toGrid(halfB.strip, -1, false, null, stripUV(halfB, uvB, -1)),
    backR: toGrid(halfB.strip, -1, true, null, stripUV(halfB, uvB, -1)),
  };
  // Side vents: from the hem up, the front and back separate at the side seam and open slightly towards the hem.
  let vent: TorsoPlan["vent"] = null;
  if (s.hem === "split") {
    const height = s.type === "tshirt" || s.type === "shirt" ? 0.075 : s.type === "coat" || s.type === "chapan" ? Math.min(0.2, 0.15 * b.length + 0.02) : 0.11;
    const rows = strips.frontL.Q.length;
    let fromRow = rows - 1;
    for (let j = rows - 1; j >= 1; j--) {
      const q = strips.frontL.Q[j][strips.frontL.Q[j].length - 1];
      if (q[1] < shellHem(q[0]) + height) fromRow = j; else break;
    }
    if (fromRow < rows - 1) {
      vent = { fromRow, height };
      const open = (g: Grid, sign: 1 | -1) => {
        const last = g.P[0].length - 1;
        for (let j = fromRow; j < rows; j++) {
          const q = g.Q[j][last];
          const t = clamp((shellHem(q[0]) + height - q[1]) / height, 0, 1);
          // Ease the opening over the last two columns so the strip stays smooth.
          for (const [i, w] of [[last, 1], [last - 1, 0.35]] as const) {
            const p = g.P[j][i];
            g.P[j][i] = [p[0] + Math.sign(p[0]) * 0.003 * t * t * w, p[1], p[2] + sign * 0.007 * t * t * w];
          }
        }
      };
      open(strips.frontL, 1); open(strips.frontR, 1); open(strips.backL, -1); open(strips.backR, -1);
    }
  }

  // Armhole ring (left side): SP → (front) → A → U → A' → (back) → SP.
  const ring: V3[] = [];
  const fl = front.L, bl = back.L, sfl = strips.frontL, sbl = strips.backL;
  for (let j = 0; j <= halfFL.split; j++) ring.push(fl.P[j][cols]);
  for (let i = 1; i <= stripCols; i++) ring.push(sfl.P[0][i]);
  const armholeU = ring.length - 1;
  for (let i = stripCols - 1; i >= 0; i--) ring.push(sbl.P[0][i]);
  for (let j = halfB.split - 1; j >= 1; j--) ring.push(bl.P[j][cols]);

  const neckFront = fTop.pts.slice(0, fTop.neckEnd + 1);
  const neckBack = backIn.pts.slice(0, backIn.neckEnd + 1);
  return {
    opening,
    frontEdgeX: fTop.edgeX,
    neckFront, neckBack,
    armhole: ring, armholeU,
    front, back, strips,
    yokeRow: { front: halfFL.keyRows[0] ?? 0, back: halfB.keyRows[0] ?? 0 },
    neckRows: { front: halfFL.neckRows, back: halfB.neckRows },
    edgeStartRow: halfFL.neckRows,
    shellHem,
    vent,
    lined,
    edgeR,
    stiffFront,
  };
}

/* ------------------------------------------------------------------ */
/* Emission                                                            */
/* ------------------------------------------------------------------ */

const axisRef = (p: V3): V3 => [0, p[1], 0];

function rowsSlice(g: Grid, from: number, to: number): Grid {
  return { ...g, P: g.P.slice(from, to + 1), Q: g.Q.slice(from, to + 1), UV: g.UV.slice(from, to + 1) };
}

export function emitTorso(scene: Scene, t: TorsoPlan, b: Block) {
  const s = b.spec;
  const shell = "shell";
  const emit = (region: GarmentRegion, g: Grid) => scene.grid(region, g.P, g.UV, { group: shell, ref: axisRef, facing: "out" });
  for (const g of [t.front.L, t.front.R]) {
    if (t.yokeRow.front > 0) {
      emit("yoke", rowsSlice(g, 0, t.yokeRow.front));
      emit("body", rowsSlice(g, t.yokeRow.front, g.P.length - 1));
    } else emit("body", g);
  }
  for (const g of [t.back.L, t.back.R]) {
    if (t.yokeRow.back > 0) {
      emit("yoke", rowsSlice(g, 0, t.yokeRow.back));
      emit("body", rowsSlice(g, t.yokeRow.back, g.P.length - 1));
    } else emit("body", g);
  }
  const stripRegion: GarmentRegion = s.panels.side ? "side-panels" : "body";
  for (const g of [t.strips.frontL, t.strips.frontR, t.strips.backL, t.strips.backR]) emit(stripRegion, g);
}

/** All shell grids (for linings, edges, flats). */
export function shellGrids(t: TorsoPlan): Grid[] {
  return [t.front.L, t.front.R, t.back.L, t.back.R, t.strips.frontL, t.strips.frontR, t.strips.backL, t.strips.backR];
}

/** Per-vertex normals of a grid (from its own faces), oriented away from the body axis. */
export function gridNormals(g: Grid): V3[][] {
  const rows = g.P.length, cols = g.P[0].length;
  const N: V3[][] = [];
  for (let j = 0; j < rows; j++) {
    const r: V3[] = [];
    for (let i = 0; i < cols; i++) {
      const pu = sub(g.P[j][Math.min(cols - 1, i + 1)], g.P[j][Math.max(0, i - 1)]);
      const pv = sub(g.P[Math.min(rows - 1, j + 1)][i], g.P[Math.max(0, j - 1)][i]);
      let n = norm([pu[1] * pv[2] - pu[2] * pv[1], pu[2] * pv[0] - pu[0] * pv[2], pu[0] * pv[1] - pu[1] * pv[0]]);
      const p = g.P[j][i];
      if (n[0] * p[0] + n[2] * p[2] < 0) n = [-n[0], -n[1], -n[2]];
      r.push(n);
    }
    N.push(r);
  }
  return N;
}

export function offsetGrid(g: Grid, d: number): Grid {
  const N = gridNormals(g);
  return { ...g, P: g.P.map((r, j) => r.map((p, i) => add(p, [N[j][i][0] * -d, N[j][i][1] * -d, N[j][i][2] * -d]))) };
}
