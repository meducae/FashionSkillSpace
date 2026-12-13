/**
 * Neckline modules: rib bands (crew, V), stand collar, shirt collar (stand + fall with points), hood (shell with
 * depth, rolled opening, lining, overlapping fronts) and notched lapels with an upper collar. Each registers its
 * front/back flat outline from the same curves (back views show only the back half of a band or collar).
 */
import type { GarmentRegion } from "@/contracts/garment";
import { add, clamp, cross, cubic3, cumulative, dot, lerp, lerp2, lerp3, madd, mirrorX, mul, norm, smoothstep, sub, type V2, type V3 } from "./math";
import type { Ctx } from "./modules";
import { capEnds, resample2, shellAt } from "./parts";
import { edgeSamples, rollEdge } from "./scene";

export interface NeckRing {
  p: V3[];
  n: V3[];
  up: V3[];
  q: V2[];
  /** Front (+1) or back (−1) surface per point. */
  side: (1 | -1)[];
  /** 0 → 1 along the ring (left front end → back → right front end). */
  s: number[];
  closed: boolean;
}

/**
 * The neckline as one curve: left front end → left HPS → centre back → right HPS → right front end. `meetCF` extends
 * the front ends to that x (a collar meeting at the centre front); `minY` trims the front parts (lapel garments).
 */
export function neckRing(c: Ctx, samples: number, opts: { meetCF?: number; minY?: number; extendCF?: number } = {}): NeckRing {
  const { b, t } = c;
  let front: V2[] = t.neckFront.map((q) => [q[0], q[1]] as V2); // HPS → front end (left)
  if (opts.minY !== undefined) {
    const cut = front.findIndex((q) => q[1] < opts.minY!);
    if (cut > 0) {
      const a = front[cut - 1], z = front[cut];
      const k = (a[1] - opts.minY) / Math.max(1e-9, a[1] - z[1]);
      front = [...front.slice(0, cut), lerp2(a, z, k)];
    }
  }
  const end = front[front.length - 1];
  if (opts.meetCF !== undefined && end[0] > opts.meetCF + 1e-4) front.push([opts.meetCF, end[1] + 0.0004]);
  if (opts.extendCF !== undefined) {
    // Continue across the centre front along the mirrored neckline (hood fronts overlap).
    const mirrored = [...t.neckFront].reverse().map(([x, y]) => [-x, y] as V2).filter((q) => q[0] > -opts.extendCF! && q[0] < -1e-4);
    front.push(...[...mirrored].reverse().reverse());
  }
  const back = t.neckBack; // HPS → CB (left)
  const q: V2[] = [], side: (1 | -1)[] = [];
  for (const p of [...front].reverse()) { q.push(p); side.push(1); }
  for (const p of back.slice(1)) { q.push(p); side.push(-1); }
  for (const p of [...back].reverse().slice(1)) { q.push([-p[0], p[1]]); side.push(-1); }
  for (const p of front.slice(1)) { q.push([-p[0], p[1]]); side.push(1); }
  const pts = q.map((p, i) => b.point(side[i], p[0], p[1]));
  const closed = t.opening === "pullover" && opts.minY === undefined && opts.extendCF === undefined;
  const cum = cumulative(pts);
  const total = cum[cum.length - 1];
  const P: V3[] = [], N: V3[] = [], U: V3[] = [], Q: V2[] = [], S: (1 | -1)[] = [], T: number[] = [];
  for (let k = 0; k <= samples; k++) {
    const target = (total * k) / samples;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < target) i++;
    const tt = clamp((target - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1]), 0, 1);
    const qq = lerp2(q[i - 1], q[i], tt);
    const sd = tt < 0.5 ? side[i - 1] : side[i];
    P.push(lerp3(pts[i - 1], pts[i], tt));
    N.push(b.normal(sd, qq[0], qq[1]));
    Q.push(qq); S.push(sd); T.push(k / samples);
  }
  for (let k = 0; k <= samples; k++) {
    const prev = P[closed ? (k + samples - 1) % samples : Math.max(0, k - 1)], next = P[closed ? (k + 1) % samples : Math.min(samples, k + 1)];
    const tan = norm(sub(next, prev));
    let up = norm(cross(N[k], tan));
    // Point into the neck opening (towards the neck axis, above the ring), robust where the ring runs vertically.
    const toNeck: V3 = [-P[k][0], Math.max(0.04, b.hps + 0.05 - P[k][1]), -0.012 - P[k][2] * 0.6];
    if (dot(up, toNeck) < 0) up = mul(up, -1);
    U.push(up);
  }
  if (closed) { P[samples] = [...P[0]] as V3; N[samples] = N[0]; U[samples] = U[0]; }
  return { p: P, n: N, up: U, q: Q, side: S, s: T, closed };
}

function leanUp(up: V3, n: V3, toVertical: number, inward: number): V3 {
  return norm(madd(norm(lerp3(up, [0, 1, 0], toVertical)), n, -inward));
}

interface BandOpts { lean: number; inward: number; thick: number; under: number; step: number; rib?: boolean }

/** A band standing on the neck ring: outer face (proud of the body by `step`), rolled top, inner face. */
function band(c: Ctx, region: GarmentRegion, ring: NeckRing, height: (i: number) => number, o: BandOpts) {
  const { scene } = c;
  const X = ring.n, Y = ring.p.map((_, i) => leanUp(ring.up[i], ring.n[i], o.lean, o.inward));
  const r = o.thick / 2;
  const rollSteps = 6;
  const profile = (i: number): V2[] => {
    const h = height(i);
    const out: V2[] = [[o.step * 0.6, -o.under], [o.step, 0.002], [o.step, h * 0.5], [o.step, h - r]];
    for (let k = 1; k < rollSteps; k++) { const ph = (Math.PI * k) / rollSteps; out.push([o.step - r + r * Math.cos(ph), h - r + r * Math.sin(ph)]); }
    out.push([o.step - 2 * r, h - r], [o.step - 2 * r, h * 0.5], [o.step - 2 * r - 0.0004, -o.under]);
    return out;
  };
  const profiles = ring.p.map((_, i) => profile(i));
  const nP = profiles[0].length;
  const rows: V3[][] = [];
  for (let k = 0; k < nP; k++) {
    rows.push(ring.p.map((p, i) => {
      const [a, d] = profiles[i][k];
      let q = add(p, add(mul(X[i], a), mul(Y[i], d)));
      // Knit rib: alternating ridges along the band (not on the rolled top).
      if (o.rib && (k < 4 || k > nP - 4) && k > 0) q = madd(q, X[i], (k < 4 ? 1 : -1) * 0.00042 * (i % 2 === 0 ? 1 : -1));
      return q;
    }));
  }
  const UV = rows.map((row, k) => { const cum = cumulative(row); return row.map((_, i) => [cum[i], k * 0.006] as V2); });
  const ref = (p: V3, _j: number, i: number) => madd(ring.p[i], X[i], -0.05);
  scene.grid(region, rows, UV, { group: region + ":band", ref, facing: "out" });
  if (!ring.closed) capEnds(scene, region, rows, region + ":band");
  const top = ring.p.map((p, i) => add(p, add(mul(X[i], o.step - r), mul(Y[i], height(i)))));
  return { rows, Y, top };
}

/** Runs of consecutive indices whose ring point is on the given side (front/back). */
function runs(ring: NeckRing, want: 1 | -1): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  ring.p.forEach((p, i) => {
    const isFront = p[2] > c0(ring) ;
    if ((want > 0) === isFront) cur.push(i);
    else if (cur.length) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  // A closed ring's first and last runs are one run across the start.
  if (ring.closed && out.length > 1 && out[0][0] === 0 && out[out.length - 1].at(-1) === ring.p.length - 1) {
    const last = out.pop()!;
    out[0] = [...last, ...out[0].slice(1)];
  }
  return out;
}
const c0 = (ring: NeckRing) => {
  let z = 0;
  for (const p of ring.p) z += p[2];
  return Math.min(-0.006, z / ring.p.length);
};

/** Flat outline of a band or collar: bottom curve + top curve per run; back view = back runs only. */
function registerBand(c: Ctx, region: GarmentRegion, ring: NeckRing, bottom: V3[], top: V3[], layer: number) {
  const q = (p: V3) => [p[0], p[1]] as V2;
  for (const run of runs(ring, 1)) if (run.length > 1) c.scene.shape(region, "front", [...run.map((i) => q(bottom[i])), ...run.map((i) => q(top[i])).reverse()], layer);
  for (const run of runs(ring, -1)) if (run.length > 1) {
    const poly = [...run.map((i) => q(bottom[i])), ...run.map((i) => q(top[i])).reverse()];
    c.scene.shape(region, "front", poly, layer - 0.2);
    c.scene.shape(region, "back", poly, layer);
  }
}

/** The inside of the back neck seen through the front neckline (front view, depth shape). */
function insideBackNeck(c: Ctx, frontTop: V2[], backBottom: V2[]) {
  const region: GarmentRegion = c.regions.has("lining") ? "lining" : "body";
  c.scene.inside(region, "front", [...frontTop, ...[...backBottom].reverse()], region === "lining");
}

/* ------------------------------------------------------------------ */

export function emitNeck(c: Ctx) {
  const s = c.b.spec;
  switch (s.neckline) {
    case "crew": case "v-neck": return neckBand(c);
    case "stand": return standCollar(c, s.type === "jacket" ? 0.046 : s.type === "coat" ? 0.05 : 0.036, false);
    case "shirt-collar": return standCollar(c, 0.03, true);
    case "hood": return hood(c);
    case "lapel": return lapels(c);
    case "collarless": return collarless(c);
  }
}

function neckBand(c: Ctx) {
  const vneck = c.b.spec.neckline === "v-neck";
  const ring = neckRing(c, vneck ? 240 : 200);
  const h = vneck ? 0.02 : 0.019;
  const res = band(c, "body", ring, () => h, { lean: 0.15, inward: 0.55, thick: 0.0036, under: 0.005, step: 0.0016, rib: true });
  registerBand(c, "body", ring, ring.p, res.top, 2.5);
  const frontTop = runs(ring, 1).flatMap((r) => r.map((i) => [res.top[i][0], res.top[i][1]] as V2));
  const backBottom = runs(ring, -1).flatMap((r) => r.map((i) => [ring.p[i][0], ring.p[i][1]] as V2));
  insideBackNeck(c, orderX(frontTop), orderX(backBottom));
  c.scene.line("stitch", "front", "body", runs(ring, 1).flatMap((r) => r.map((i) => [ring.p[i][0], ring.p[i][1] - 0.006] as V2)));
}

/** Sort a curve's points left to right (for the inside shapes). */
const orderX = (pts: V2[]) => [...pts].sort((a, b) => a[0] - b[0]);

function collarless(c: Ctx) {
  const { t } = c;
  if (t.opening === "wrap") {
    // The V between the crossing fronts shows the inside back.
    const diag = t.neckFront;
    let k = diag.findIndex((p) => p[0] <= 0);
    if (k < 1) k = diag.length - 1;
    const yc = lerp(diag[k - 1][1], diag[k][1], diag[k - 1][0] / Math.max(1e-6, diag[k - 1][0] - diag[k][0]));
    const left = [...diag.slice(0, k), [0, yc] as V2];
    const bk = t.neckBack;
    const region: GarmentRegion = c.regions.has("lining") ? "lining" : "body";
    c.scene.inside(region, "front", [...left, ...[...left].reverse().slice(1).map(([x, y]) => [-x, y] as V2), ...bk.map(([x, y]) => [-x, y] as V2).slice(1), ...[...bk].reverse().slice(1, -1)], region === "lining");
    return;
  }
  const fr = t.neckFront, bk = t.neckBack;
  const frontCurve = [...[...fr].reverse().map(([x, y]) => [-x, y] as V2), ...fr.slice(1)].map(([x, y]) => [x, y] as V2);
  insideBackNeck(c, orderX(frontCurve), orderX([...bk.map(([x, y]) => [-x, y] as V2), ...bk]));
  c.scene.line("stitch", "front", "body", orderX(frontCurve).map(([x, y]) => [x, y - 0.012] as V2));
}

/* Stand collar and shirt collar ---------------------------------------- */

function standCollar(c: Ctx, h: number, shirt: boolean) {
  const { b, t, scene } = c;
  const meet = t.opening === "zip" ? 0.0042 : t.opening === "buttons" ? 0 : undefined;
  const ring = neckRing(c, 110, { meetCF: meet });
  const n = ring.p.length;
  const height = (i: number) => {
    if (ring.closed) return h;
    const e = Math.min(i, n - 1 - i) / (n - 1);
    return h * (0.82 + 0.18 * smoothstep(0, 0.1, e));
  };
  const res = band(c, "collar", ring, height, { lean: 0.5, inward: 0.14, thick: 0.0052, under: 0.005, step: 0.0012 });
  registerBand(c, "collar", ring, ring.p, res.top, 8);
  const frontTop = runs(ring, 1).flatMap((r) => r.map((i) => [res.top[i][0], res.top[i][1]] as V2));
  insideBackNeck(c, orderX(frontTop), orderX(runs(ring, -1).flatMap((r) => r.map((i) => [ring.p[i][0], ring.p[i][1]] as V2))));
  if (!shirt) {
    scene.line("stitch", "front", "collar", runs(ring, 1).flatMap((r) => r.map((i) => [res.top[i][0], res.top[i][1] - 0.005] as V2)));
    return;
  }
  // Fall: from just outside the stand's top, folded out and down over it; points spreading towards the shoulders.
  const endY = t.neckFront[t.neckFront.length - 1][1];
  const tipQ: V2 = [0.064, endY - 0.026];
  const tipL = (() => { const sh = shellAt(b, t, 1, tipQ[0], tipQ[1]); return madd(sh.p, sh.n, 0.0042); })();
  fall(c, "collar", ring, res.top, res.Y, { drop: 0.012, tipL, pointSpan: 0.17, rows: 9 });
}

interface FallOpts { drop: number; tipL: V3; pointSpan: number; rows: number }

/** A collar fall from the fold line (top of the stand) down over it onto the body, with points at the front ends. */
function fall(c: Ctx, region: GarmentRegion, ring: NeckRing, fold: V3[], Y: V3[], o: FallOpts) {
  const { scene } = c;
  const n = ring.p.length;
  const top: V3[][] = [], under: V3[][] = [];
  for (let k = 0; k <= o.rows; k++) { top.push([]); under.push([]); }
  const edge: V3[] = [];
  for (let i = 0; i < n; i++) {
    const X = ring.n[i];
    const F = madd(madd(fold[i], X, 0.0016), Y[i], 0.0008);
    const regular = madd(madd(ring.p[i], ring.up[i], -o.drop), X, 0.0048);
    const e = Math.min(ring.s[i], 1 - ring.s[i]);
    const pw = Math.pow(1 - smoothstep(0, o.pointSpan, e), 1.4);
    const tip = ring.s[i] < 0.5 ? o.tipL : mirrorX(o.tipL);
    const E = lerp3(regular, tip, ring.closed ? 0 : pw);
    edge.push(E);
    const P1 = madd(madd(F, X, 0.009), Y[i], 0.0025);
    const P2 = madd(lerp3(E, F, 0.4), X, 0.007);
    for (let k = 0; k <= o.rows; k++) {
      const u = k / o.rows;
      const p = cubic3(F, P1, P2, E, u);
      top[k].push(p);
      under[k].push(madd(p, X, -0.0022 * smoothstep(0, 0.18, u)));
    }
  }
  const uv = (rows: V3[][]) => rows.map((row, k) => { const cum = cumulative(row); return row.map((_, i) => [cum[i], k * 0.006] as V2); });
  const ref = (_p: V3, _j: number, i: number) => madd(ring.p[i], ring.n[i], -0.05);
  scene.grid(region, top, uv(top), { group: region + ":fall", ref, facing: "out" });
  scene.grid(region, under, uv(under), { group: region + ":under", ref, facing: "in" });
  // Rolled outer edge joining the two layers.
  const last = top[o.rows], lastU = under[o.rows];
  const rows3: V3[][] = [];
  for (let k = 0; k <= 4; k++) {
    const a = (Math.PI * k) / 4;
    rows3.push(last.map((p, i) => {
      const mid = lerp3(p, lastU[i], 0.5);
      const outDir = norm(sub(p, top[o.rows - 1][i]));
      return add(mid, add(mul(norm(sub(p, lastU[i])), 0.0011 * Math.cos(a)), mul(outDir, 0.0011 * Math.sin(a))));
    }));
  }
  scene.grid(region, rows3, uv(rows3), { group: region + ":edge", ref, facing: "out" });
  if (!ring.closed) {
    // Close the point edges.
    for (const i of [0, n - 1]) {
      const strip = [top.map((r) => r[i]), under.map((r) => r[i])];
      scene.grid(region, strip, strip.map((r, k) => r.map((_, j) => [j * 0.006, k * 0.002] as V2)), { group: region + ":tip", ref: (p) => [0, p[1], -0.02], facing: "out" });
    }
  }
  // Flats: the fall's front runs (over the stand) and the back run (seen behind, and from the back view).
  const q = (p: V3) => [p[0], p[1]] as V2;
  const foldQ = fold.map(q), edgeQ = edge.map(q);
  for (const run of runs(ring, 1)) if (run.length > 1) {
    c.scene.shape(region, "front", [...run.map((i) => foldQ[i]), ...run.map((i) => edgeQ[i]).reverse()], 8.5);
    c.scene.line("stitch", "front", region, run.map((i) => lerp2(edgeQ[i], foldQ[i], 0.12)));
  }
  for (const run of runs(ring, -1)) if (run.length > 1) {
    const shape = [...run.map((i) => foldQ[i]), ...run.map((i) => edgeQ[i]).reverse()];
    c.scene.shape(region, "back", shape, 8.5);
    c.scene.shape(region, "front", shape, 8.3);
    c.scene.line("fold", "back", region, run.map((i) => foldQ[i]));
  }
  c.scene.line("fold", "front", region, runs(ring, 1).flatMap((r) => r.map((i) => foldQ[i])));
}

/* Hood ------------------------------------------------------------------ */

function hood(c: Ctx) {
  const { b, scene, t } = c;
  const H: V3 = [0, 1.585, -0.028];
  const R: V3 = [0.138, 0.2, 0.158];
  const proj = (p: V3, w: number): V3 => {
    const d = sub(p, H);
    const qn = Math.sqrt((d[0] / R[0]) ** 2 + (d[1] / R[1]) ** 2 + (d[2] / R[2]) ** 2);
    return lerp3(p, add(H, mul(d, 1 / Math.max(1e-6, qn))), w);
  };
  const ov = t.opening === "pullover" ? 0.028 : 0.0042;
  // Base: from the overlap point across the centre front, around to the centre back (left half).
  const ring = neckRing(c, 120, { extendCF: t.opening === "pullover" ? ov : undefined, meetCF: t.opening === "zip" ? 0.0042 : undefined });
  let half = 0;
  for (let i = 0; i < ring.p.length; i++) if (ring.side[i] < 0 && Math.abs(ring.q[i][0]) < 1e-3) { half = i; break; }
  if (!half) half = Math.floor(ring.p.length / 2);
  const base = ring.p.slice(0, half + 1);
  const A = base[0], B = base[base.length - 1];
  const D: V3 = proj([0, 1.752, 0.085], 1); // on the hood surface, so every projection of it agrees
  const cols = 28, rows = 26;
  const opening = [A, [0.07, 1.5, 0.098] as V3, [0.104, 1.62, 0.088] as V3, [0.074, 1.718, 0.088] as V3, D];
  // Centre seam as ONE side: neck at the back → back of the head → over the crown → forehead (no folded corner).
  const seam = [B, [0, B[1] + 0.085, B[2] - 0.085] as V3, [0, 1.66, -0.186] as V3, [0, 1.79, -0.11] as V3, [0, 1.822, -0.005] as V3, D];
  const AD = (v: number) => catmull(opening, v);
  const BD = (v: number) => catmull(seam, v);
  const bc = cumulative(base);
  const baseAt = (u: number) => {
    const s2 = u * bc[bc.length - 1];
    let i = 1;
    while (i < bc.length - 1 && bc[i] < s2) i++;
    return lerp3(base[i - 1], base[i], clamp((s2 - bc[i - 1]) / Math.max(1e-9, bc[i] - bc[i - 1]), 0, 1));
  };
  const P: V3[][] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const w = smoothstep(0.04, 0.4, v);
    const row: V3[] = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      // Coons patch with its top side collapsed to D (a fan towards the forehead point).
      const ab = baseAt(u), ad = AD(v), bd = BD(v);
      const linU = add(mul(sub(ad, add(mul(A, 1 - v), mul(D, v))), 1 - u), mul(sub(bd, add(mul(B, 1 - v), mul(D, v))), u));
      const coons = add(add(mul(ab, 1 - v), mul(D, v)), linU);
      const raw = i === 0 ? ad : i === cols ? bd : coons;
      let p = proj(raw, w * (0.35 + 0.65 * smoothstep(0, 0.25, u)));
      if (i > 0 && i < cols) p = madd(p, norm([p[0], 0, p[2] + 0.02]), 0.016 * Math.sin(Math.PI * v) * smoothstep(0.05, 0.5, u) * (1 - v));
      if (i === cols) p = [0, p[1], p[2]];
      row.push(p);
    }
    P.push(row);
  }
  // Overlapping fronts at the base: the left front lies on top of the right one.
  const lift = (sign: 1 | -1) => P.map((r, j) => r.map((p, i) => {
    const w = (1 - smoothstep(0.02, 0.3, j / rows)) * (1 - smoothstep(0.05, 0.3, i / cols));
    return madd(p, norm([p[0] * 0.3, 0.05, 1]), sign * 0.0032 * w);
  }));
  const PL = lift(1), PRbase = lift(-1);
  const UVg = PL.map((row, j) => { const cum = cumulative(row); return row.map((_, i) => [cum[i], j * (0.42 / rows)] as V2); });
  const ref = (p: V3): V3 => [0, Math.min(p[1], 1.6), -0.03];
  const PR = PRbase.map((r) => r.map(mirrorX).reverse());
  const UVR = UVg.map((r) => r.map(([u, v]) => [-u, v] as V2).reverse());
  scene.grid("hood", PL, UVg, { group: "hood", ref, facing: "out" });
  scene.grid("hood", PR, UVR, { group: "hood", ref, facing: "out" });
  // Lining inside, joined to the shell by a rolled opening edge (a drawcord channel).
  const th = 0.0075;
  for (const [shell, mirrored] of [[PL, false], [PRbase, true]] as const) {
    const N = normalsAround(shell, ref);
    // On the centre seam both halves must offset identically (normal in the x = 0 plane).
    for (const r of N) { const n = r[cols]; r[cols] = norm([0, n[1], n[2]]); }
    const L = shell.map((r, j) => r.map((p, i) => madd(p, N[j][i], -th)));
    const Lw = mirrored ? L.map((r) => r.map(mirrorX).reverse()) : L;
    scene.grid("lining", Lw, mirrored ? UVR : UVg, { group: "hood:lining", ref, facing: "in" });
    const edge = shell.map((r) => r[0]), inner = shell.map((r) => r[1]);
    const e = edgeSamples(mirrored ? edge.map(mirrorX) : edge, mirrored ? inner.map(mirrorX) : inner, (p) => sub(p, ref(p)));
    rollEdge(scene, "hood", e, { r: th / 2, depth: 0, group: "hood:edge", steps: 7 });
  }
  // Flats. Front: the hood outline; inside the opening, the lining. Back: hood with its centre seam.
  const rim: V2[] = PL.map((r) => [r[0][0], r[0][1]] as V2);
  // Outline = convex hull of the projected hood (both halves), which is how the hood reads in a flat.
  const cloud: V2[] = [];
  for (const r of PL) for (const p of r) cloud.push([p[0] + Math.sign(p[0]) * th * 0.5, p[1]], [-p[0] - Math.sign(p[0]) * th * 0.5, p[1]]);
  const hoodShape = hull(cloud);
  scene.shape("hood", "front", hoodShape, 9);
  scene.shape("hood", "back", hoodShape, 9);
  const openingShape: V2[] = [...rim, ...rim.map(([x, y]) => [-x, y] as V2).reverse()];
  scene.shape("lining", "front", openingShape, 10);
  scene.inside("lining", "front", openingShape);
  scene.line("fold", "front", "hood", rim.map(([x, y]) => [x - th, y] as V2));
  scene.line("fold", "front", "hood", rim.map(([x, y]) => [-x + th, y] as V2));
  scene.line("seam", "back", "hood", PL.slice(2).map((r) => [0, r[cols][1]] as V2));
  void b;
}

/** Monotone-chain convex hull (counter-clockwise). */
function hull(points: V2[]): V2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [], upper: V2[] = [];
  for (const q of p) { while (lower.length >= 2 && cr(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of [...p].reverse()) { while (upper.length >= 2 && cr(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function catmull(pts: V3[], t: number): V3 {
  const n = pts.length - 1;
  const f = clamp(t, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(f)), u = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  const u2 = u * u, u3 = u2 * u;
  return [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3)) as V3;
}

function normalsAround(P: V3[][], ref: (p: V3) => V3): V3[][] {
  const rows = P.length, cols = P[0].length;
  return P.map((r, j) => r.map((p, i) => {
    const pu = sub(P[j][Math.min(cols - 1, i + 1)], P[j][Math.max(0, i - 1)]);
    const pv = sub(P[Math.min(rows - 1, j + 1)][i], P[Math.max(0, j - 1)][i]);
    let nn = norm(cross(pu, pv));
    if (dot(nn, sub(p, ref(p))) < 0) nn = mul(nn, -1);
    return nn;
  }));
}

/* Lapels ---------------------------------------------------------------- */

function lapels(c: Ctx) {
  const { b, scene, t } = c;
  const s = b.spec;
  const hps = b.hps;
  const fn = t.neckFront; // roll line, HPS → break point (left half)
  const brk = fn[fn.length - 1];
  const wide = s.type === "coat" ? 1.08 : s.type === "vest" ? 0.72 : 1;
  const gorgeY = hps - 0.062;
  // Roll line point at the gorge height.
  let gi = fn.findIndex((q) => q[1] < gorgeY);
  if (gi < 1) gi = 1;
  const rollAtGorge = lerp2(fn[gi - 1], fn[gi], (fn[gi - 1][1] - gorgeY) / Math.max(1e-9, fn[gi - 1][1] - fn[gi][1]));
  const tip: V2 = [rollAtGorge[0] + 0.086 * wide, gorgeY - 0.052];
  const notch: V2 = [rollAtGorge[0] + 0.06 * wide, gorgeY - 0.03];
  const gorge: V2 = [rollAtGorge[0] + 0.045 * wide, gorgeY];
  const outer: V2[] = [];
  for (let k = 0; k <= 20; k++) {
    const u = k / 20;
    outer.push([lerp(brk[0], tip[0], u) + 0.014 * Math.sin(Math.PI * u) * wide, lerp(brk[1], tip[1], Math.pow(u, 0.92))]);
  }
  outer.push(notch, gorge);
  const rollLine = [...fn.slice(0, gi), rollAtGorge].reverse(); // gorge height → … wait: reversed = break → gorge height
  const roll = resample2([...fn.slice(gi), ].length ? [...fn].reverse().filter((q) => q[1] <= gorgeY + 1e-9).concat([rollAtGorge]) : rollLine, 26);
  const edge = resample2(outer, 26);
  const rowsN = 9;
  const P: V3[][] = [], Q: V2[][] = [];
  for (let k = 0; k <= rowsN; k++) {
    const f = k / rowsN;
    const row: V3[] = [], qr: V2[] = [];
    for (let i = 0; i <= 26; i++) {
      const q = lerp2(roll[i], edge[i], f);
      const sh = shellAt(b, t, 1, q[0], q[1]);
      row.push(madd(sh.p, sh.n, 0.0046 + 0.0018 * Math.sin(Math.PI * Math.min(1, f * 1.4))));
      qr.push(q);
    }
    P.push(row); Q.push(qr);
  }
  const UV = Q.map((r) => r.map(([x, y]) => [x, y] as V2));
  for (const mirror of [false, true]) {
    const PP = mirror ? P.map((r) => r.map(mirrorX)) : P;
    scene.grid("lapels", PP, mirror ? UV.map((r) => r.map(([u, v]) => [-u, v] as V2)) : UV, { group: "lapel", ref: (p) => [0, p[1], 0], facing: "out" });
    // Fold along the roll line, from the front's edge up onto the lapel.
    const base = roll.map((q) => { const sh = shellAt(b, t, 1, q[0], q[1]); return mirror ? mirrorX(sh.p) : sh.p; });
    const lap = PP[0];
    const fold: V3[][] = [];
    const towardCF: V3 = mirror ? [1, 0, 0] : [-1, 0, 0];
    for (let k = 0; k <= 5; k++) {
      const a = (Math.PI * k) / 5;
      fold.push(base.map((p, i) => {
        const mid = lerp3(p, lap[i], 0.5);
        const span = Math.hypot(...sub(lap[i], p));
        return add(mid, add(mul(norm(sub(lap[i], p)), -Math.cos(a) * 0.5 * span), mul(towardCF, 0.0026 * Math.sin(a))));
      }));
    }
    scene.grid("lapels", fold, fold.map((r) => r.map((p) => [p[0], p[1]] as V2)), { group: "lapel:fold", ref: (p) => [mirror ? -0.3 : 0.3, p[1], -0.05], facing: "out" });
    const e = PP[rowsN], inner = PP[rowsN - 1];
    rollEdge(scene, "lapels", edgeSamples(e, inner, () => [0, 0, 1]), { r: 0.0023, depth: 0.004, group: "lapel:edge", steps: 4 });
  }
  // Upper collar: stand + fall around the back neck, ending in collar points above the notches.
  const ring = neckRing(c, 90, { minY: hps - 0.026 });
  const n = ring.p.length;
  const res = band(c, "lapels", ring, (i) => {
    const e = Math.min(i, n - 1 - i) / (n - 1);
    return 0.006 + 0.02 * smoothstep(0, 0.2, e);
  }, { lean: 0.45, inward: 0.1, thick: 0.005, under: 0.004, step: 0.0012 });
  const tipQ: V2 = [notch[0] - 0.006, notch[1] + 0.012];
  const tipSh = shellAt(b, t, 1, tipQ[0], tipQ[1]);
  registerBand(c, "lapels", ring, ring.p, res.top, 7.9);
  fall(c, "lapels", ring, res.top, res.Y, { drop: 0.03, tipL: madd(tipSh.p, tipSh.n, 0.0075), pointSpan: 0.22, rows: 9 });
  // Flats.
  const lapelShape = [...roll, ...[...edge].reverse()];
  scene.shape("lapels", "front", lapelShape, 8);
  scene.shape("lapels", "front", lapelShape.map(([x, y]) => [-x, y] as V2), 8);
  scene.line("fold", "front", "lapels", roll);
  scene.line("fold", "front", "lapels", roll.map(([x, y]) => [-x, y] as V2));
  scene.line("stitch", "front", "lapels", resample2(outer, 30).map(([x, y]) => [x - 0.004, y] as V2));
  scene.line("stitch", "front", "lapels", resample2(outer, 30).map(([x, y]) => [-x + 0.004, y] as V2));
  // The inside back seen in the V between the lapels, up the whole roll line to the back neckline.
  const fullRoll = [...fn].reverse(); // break → HPS (left)
  const bk = t.neckBack; // HPS → CB (left)
  const vInside: V2[] = [...fullRoll, ...bk.slice(1), ...[...bk].reverse().slice(1).map(([x, y]) => [-x, y] as V2), ...[...fullRoll].reverse().slice(1).map(([x, y]) => [-x, y] as V2)];
  const region: GarmentRegion = c.regions.has("lining") ? "lining" : "body";
  scene.inside(region, "front", vInside, region === "lining");
}
