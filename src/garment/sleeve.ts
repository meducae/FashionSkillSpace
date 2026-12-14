/**
 * Sleeves: a tube swept along a gently bent arm axis. Its first ring IS the armhole ring of the torso (shared
 * points, so there is no gap); the next rings blend from that ring into circles around the axis. Where the sleeve's
 * inner side would pass inside the torso (arms hang close to the body), it is pushed out onto the torso surface.
 * A dropped shoulder keeps this geometry and moves the seam down the arm: the first `drop` metres belong to the body.
 */
import type { GarmentRegion } from "@/contracts/garment";
import { Block, N_EXP } from "./block";
import { add, clamp, cross, cumulative, deg, dot, lerp, madd, mirrorX, mul, norm, smoothstep, sub, type V2, type V3 } from "./math";
import type { Scene } from "./scene";
import type { TorsoPlan } from "./torso";

export interface SleevePlan {
  /** Rings (left side), ring 0 = armhole. */
  rings: V3[][];
  /** Axis distance of each ring. */
  d: number[];
  /** Index of the ring where the sleeve region starts (dropped shoulder), 0 when not dropped. */
  seamRing: number;
  /** Index (in each ring) of the shoulder line (top) and underarm point. */
  top: number;
  under: number;
  axis: (d: number) => { c: V3; a: V3; o: V3; n: V3 };
  radius: (d: number) => number;
  end: number;
  /** Ring index where the sleeve ends (cuff starts / hem). */
  last: number;
  cuff: { kind: "none" | "band" | "rib" | "turn-up"; length: number; radius: number };
}

const SLEEVE_BODY_GIRTH = 0.31; // base bicep

export function planSleeve(b: Block, t: TorsoPlan): SleevePlan {
  const s = b.spec;
  const L = s.sleeve.length / 100;
  const drop = b.drop;
  const totalReach = L + drop;
  const reach = totalReach <= 0.64 ? totalReach : 0.64 + (totalReach - 0.64) * 0.4;
  const theta = deg(lerp(31, 17, smoothstep(0.22, 0.5, totalReach)));
  const bicepG = SLEEVE_BODY_GIRTH + s.sleeve.width / 100 + drop * 0.35;
  const rB = bicepG / (2 * Math.PI);
  const cuffKind = s.sleeve.cuff;
  // A cuff never takes more than ~35 % of a (very short) sleeve.
  const cuffLen = cuffKind === "none" ? 0 : Math.min(cuffKind === "rib" ? 0.065 : cuffKind === "turn-up" ? 0.055 : 0.06, Math.max(0.018, 0.35 * totalReach));
  const hemG = totalReach < 0.38 ? bicepG * lerp(0.98, 0.86, smoothstep(0.12, 0.38, totalReach)) : Math.max(0.245, bicepG * 0.72);
  const cuffG = cuffKind === "band" ? Math.max(0.225, hemG * 0.86) : cuffKind === "rib" ? 0.205 : hemG;
  const end = reach - (cuffKind === "band" || cuffKind === "rib" ? cuffLen - 0.008 : 0);
  // Axis: from the shoulder joint, upper arm then forearm, slightly forward.
  const sp: V3 = [b.sp[0], b.sp[1], b.zSeam];
  const up1: V3 = norm([Math.sin(theta), -Math.cos(theta) * Math.cos(deg(3)), Math.cos(theta) * Math.sin(deg(3))]);
  const up2: V3 = norm([Math.sin(theta - deg(3)), -Math.cos(theta - deg(3)) * Math.cos(deg(13)), Math.cos(theta) * Math.sin(deg(13))]);
  const frameAt = (a: V3) => {
    const z: V3 = [0, 0, 1];
    const n = norm(madd(z, a, -dot(z, a)));
    const o = norm(cross(n, a));
    return { n, o };
  };
  const f0 = frameAt(up1);
  const bulge = 0.012 + 0.012 * smoothstep(0, 0.1, drop);
  const start = madd(add(sp, mul(f0.o, bulge - rB * 1.04)), [0, 0, 1], 0.004);
  const steps = 400, maxD = Math.max(end, 0.05) + 0.02;
  const C: V3[] = [start], A: V3[] = [];
  const dirAt = (d: number) => norm([
    lerp(up1[0], up2[0], smoothstep(0.24, 0.4, d)),
    lerp(up1[1], up2[1], smoothstep(0.24, 0.4, d)),
    lerp(up1[2], up2[2], smoothstep(0.24, 0.4, d)),
  ]);
  for (let k = 0; k <= steps; k++) {
    const d = (maxD * k) / steps;
    const a = dirAt(d);
    A.push(a);
    if (k > 0) C.push(madd(C[k - 1], a, maxD / steps));
  }
  const axis = (d: number) => {
    const f = clamp((d / maxD) * steps, 0, steps);
    const i = Math.min(steps - 1, Math.floor(f)), tt = f - i;
    const c: V3 = [lerp(C[i][0], C[i + 1][0], tt), lerp(C[i][1], C[i + 1][1], tt), lerp(C[i][2], C[i + 1][2], tt)];
    const a = dirAt(d);
    const { n, o } = frameAt(a);
    return { c, a, o, n };
  };
  const rEnd = (cuffKind === "band" || cuffKind === "rib" ? cuffG / (2 * Math.PI) + 0.004 : hemG / (2 * Math.PI));
  const radius = (d: number) => {
    const elbow = 0.31;
    if (d < 0.1) return rB * (1.02 + 0.03 * (1 - d / 0.1));
    if (end <= 0.12) return lerp(rB, rEnd, smoothstep(0.1, Math.max(0.11, end), d));
    const rE = lerp(rB, rEnd, 0.42);
    if (d < elbow) return lerp(rB, rE, smoothstep(0.1, elbow, d));
    // Gathers into a band or rib cuff over the last few centimetres.
    const gather = cuffKind === "band" || cuffKind === "rib" ? smoothstep(end - 0.05, end, d) : 0;
    const before = lerp(rE, Math.max(rEnd, hemG / (2 * Math.PI)), smoothstep(elbow, end, d));
    return lerp(before, rEnd, gather);
  };
  // Ring 0 = armhole. Assign each ring point an angle φ (0 = top/shoulder line, π = underarm, front first).
  const ring0 = t.armhole;
  const M = ring0.length;
  const cum = cumulative([...ring0, ring0[0]]);
  const frontLen = cum[t.armholeU], total = cum[M];
  const phi = ring0.map((_, i) => (i <= t.armholeU ? (Math.PI * cum[i]) / frontLen : Math.PI + (Math.PI * (cum[i] - frontLen)) / (total - frontLen)));
  const blend = Math.min(0.13 + drop * 0.4, Math.max(0.06, end * 0.6));
  const ds: number[] = [0];
  const nRows = Math.max(6, Math.ceil(end / 0.017));
  for (let k = 1; k <= nRows; k++) ds.push((end * k) / nRows);
  // Insert the dropped-shoulder seam as an exact ring.
  let seamRing = 0;
  if (drop > 0.005 && drop < end - 0.02) {
    let k = ds.findIndex((d) => d > drop);
    if (k > 0) { if (ds[k] - drop < 0.004) ds[k] = drop; else if (drop - ds[k - 1] < 0.004) { k--; ds[k] = drop; } else ds.splice(k, 0, drop); seamRing = k; }
  }
  const rings: V3[][] = [];
  for (const d of ds) {
    if (d === 0) { rings.push(ring0.map((p) => [...p] as V3)); continue; }
    const { c, a, o, n } = axis(d);
    const r = radius(d);
    const w = smoothstep(0, blend, d);
    const capBulge = 0.01 * Math.sin(Math.PI * clamp(d / (blend * 1.4), 0, 1));
    const row: V3[] = [];
    for (let i = 0; i < M; i++) {
      const ph = phi[i];
      let circle = add(c, add(mul(o, r * Math.cos(ph)), mul(n, r * Math.sin(ph))));
      circle = madd(circle, o, capBulge * Math.max(0, Math.cos(ph)) ** 2);
      const moved = madd(ring0[i], a, d);
      row.push([lerp(moved[0], circle[0], w), lerp(moved[1], circle[1], w), lerp(moved[2], circle[2], w)]);
    }
    rings.push(row);
  }
  // Keep the sleeve outside the torso: push points that fall inside the body section onto its surface.
  for (let k = 1; k < rings.length; k++) for (const p of rings[k]) pushOut(b, p);
  return {
    rings, d: ds, seamRing, top: 0, under: t.armholeU, axis, radius, end, last: rings.length - 1,
    cuff: { kind: cuffKind, length: cuffLen, radius: cuffG / (2 * Math.PI) },
  };
}

function pushOut(b: Block, p: V3) {
  const y = p[1];
  if (y > b.yU + 0.01 || y < b.hemCB) return;
  const r = b.ring(Math.min(y, b.yU));
  const side = p[2] >= 0 ? r.f : r.b;
  const zz = Math.abs(p[2]) / side;
  if (zz >= 1) return;
  const xs = r.hw * Math.pow(1 - Math.pow(zz, N_EXP), 1 / N_EXP);
  const margin = 0.004 + Math.abs(b.foldAmount(p[2] >= 0 ? 1 : -1, xs, y, false)) * 1.2;
  if (Math.abs(p[0]) < xs + margin) p[0] = Math.sign(p[0] || 1) * (xs + margin);
}

/** UVs for column-ordered rings (rows × (M+1)): u = signed arc length from the shoulder line, v = down the sleeve. */
function ringUV(P: V3[][], iTop: number, v0: number[]): V2[][] {
  const out: V2[][] = [];
  for (let k = 0; k < P.length; k++) {
    const r = P[k];
    const c = [0];
    for (let i = 1; i < r.length; i++) c.push(c[i - 1] + Math.hypot(...sub(r[i], r[i - 1])));
    out.push(r.map((_, i) => [c[i] - c[iTop], 0] as V2));
  }
  for (let i = 0; i < P[0].length; i++) {
    let v = v0[i];
    out[0][i][1] = v;
    for (let k = 1; k < P.length; k++) {
      v += Math.hypot(...sub(P[k][i], P[k - 1][i]));
      out[k][i][1] = v;
    }
  }
  return out;
}

export function emitSleeves(scene: Scene, b: Block, sp: SleevePlan) {
  const s = b.spec;
  const M = sp.rings[0].length;
  const top = sp.top;
  // Cap offset (v at the armhole): height below the shoulder point along the arm.
  const a0 = sp.axis(0).a;
  const v0 = sp.rings[0].map((p) => Math.max(0, dot(sub(p, sp.rings[0][top]), a0)));
  // Sleeve compression folds near the elbow and above the cuff (deterministic).
  const rings = sp.rings.map((r) => r.map((p) => [...p] as V3));
  const totalReach = s.sleeve.length / 100 + b.drop;
  const bunch = Math.max(0, totalReach - 0.64);
  for (let k = 1; k < rings.length; k++) {
    const d = sp.d[k];
    const { c, a } = sp.axis(d);
    const elbow = Math.exp(-(((d - 0.31) / 0.06) ** 2)) * 0.0035;
    const cuff = smoothstep(sp.end - 0.16 - bunch, sp.end - 0.02, d) * (0.002 + bunch * 0.05);
    const amp = (elbow + cuff) * smoothstep(0.1, 0.18, d);
    if (amp <= 0) continue;
    for (let i = 0; i < M; i++) {
      const p = rings[k][i];
      const radial = norm(madd(sub(p, c), a, -dot(sub(p, c), a)));
      const ph = (2 * Math.PI * i) / M;
      const wave = Math.sin(d * 120 + 2.2 * Math.sin(ph * 2 + 0.7)) * (0.65 + 0.35 * Math.cos(ph * 3));
      const pressed = Math.abs(p[0]) < b.hw(Math.min(p[1], b.yU)) + 0.03 && p[1] < b.yU ? 0.2 : 1;
      rings[k][i] = madd(p, radial, amp * wave * pressed);
    }
  }
  const cols = (r: V3[]) => Array.from({ length: M + 1 }, (_, i) => r[(sp.under + i) % M]);
  // Columns start at the underarm (seam) and wrap around once.
  const P = rings.map(cols);
  const iTop = (top - sp.under + M) % M;
  const UV = ringUV(P, iTop, Array.from({ length: M + 1 }, (_, i) => v0[(sp.under + i) % M]));
  const ref = (p: V3) => {
    let best = sp.axis(0).c, bd = Infinity;
    for (let d = 0; d <= sp.end + 0.02; d += 0.02) { const c = sp.axis(d).c; const dd = Math.hypot(...sub(p, c)); if (dd < bd) { bd = dd; best = c; } }
    return best;
  };
  const stripe = s.panels.sleeveStripe && s.sleeve.length > 0;
  const stripeHalf = 1; // ring steps on each side of the shoulder line
  const sides: [boolean][] = [[false], [true]];
  for (const [mirror] of sides) {
    const PM = mirror ? P.map((r) => r.map(mirrorX).reverse()) : P;
    const UVM = mirror ? UV.map((r) => r.map(([u, v]) => [-u, v] as V2).reverse()) : UV;
    const refM = mirror ? (p: V3) => mirrorX(ref(mirrorX(p))) : ref;
    const split = (from: number, to: number, region: GarmentRegion) => {
      if (to - from < 1) return;
      const rowsP = PM.slice(from, to + 1), rowsU = UVM.slice(from, to + 1);
      if (!stripe) { scene.grid(region, rowsP, rowsU, { group: "sleeve", ref: refM, facing: "out" }); return; }
      // Columns from the underarm: the shoulder line sits at column (top - under) mod M.
      const cTop = mirror ? M - iTop : iTop;
      const c0 = cTop - stripeHalf, c1 = cTop + stripeHalf;
      const sub3 = (a: number, z: number) => ({ P: rowsP.map((r) => r.slice(a, z + 1)), U: rowsU.map((r) => r.slice(a, z + 1)) });
      const left = sub3(0, c0), mid = sub3(c0, c1), right = sub3(c1, M);
      scene.grid(region, left.P, left.U, { group: "sleeve", ref: refM, facing: "out" });
      scene.grid(region === "sleeves" ? "sleeve-stripes" : region, mid.P, mid.U, { group: "sleeve", ref: refM, facing: "out" });
      scene.grid(region, right.P, right.U, { group: "sleeve", ref: refM, facing: "out" });
    };
    if (s.sleeve.length === 0) {
      // Sleeveless with a dropped shoulder: the extension belongs to the body.
      if (sp.last > 0) scene.grid("body", PM, UVM, { group: "sleeve", ref: refM, facing: "out" });
      continue;
    }
    if (sp.seamRing > 0) {
      const rowsP = PM.slice(0, sp.seamRing + 1), rowsU = UVM.slice(0, sp.seamRing + 1);
      scene.grid("body", rowsP, rowsU, { group: "sleeve", ref: refM, facing: "out" });
    }
    split(sp.seamRing, sp.last, "sleeves");
  }
  return { rings };
}

export function sleeveEndFrame(sp: SleevePlan, rings: V3[][]) {
  const k = sp.last;
  const { c, a, o, n } = sp.axis(sp.d[k]);
  return { ring: rings[k], prev: rings[Math.max(0, k - 1)], c, a, o, n };
}

export { SLEEVE_BODY_GIRTH };
