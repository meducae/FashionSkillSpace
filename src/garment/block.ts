/**
 * The body block: one unisex M base (metres, y-up, front = +z, centred on x = 0 / z = 0) and the garment surface
 * built on it from the spec's numbers (ease, flare, length, shoulder drop).
 *
 * The torso surface is described over the FRONT VIEW: for a point (x, y) the front surface has depth z = zAt(+1, x, y)
 * and the back surface z = zAt(−1, x, y). Below the shoulders a horizontal section is a superellipse ring (flatter
 * front, deeper back) whose girth follows the spec; above, the section rounds over the shoulder ("cap") into the
 * shoulder seam (the ridge). Because the 3D is a lift of front-view curves, the technical flats and the 3D share the
 * same outlines. A regular parameter (γ, y) is used for meshing: x = hw(y)·ξ(γ), with ξ = |sin γ|^(2/n).
 */
import type { GarmentSpec } from "@/contracts/garment";
import { clamp, deg, hash32, lerp, norm, cross, sub, prng, smoothstep, type V3 } from "./math";

export const HPS = 1.45;
export const N_EXP = 2.3;
const NECK_X = 0.075;
const SHOULDER_X = 0.22;
const SHOULDER_ROUND = 0.011;

export interface Ring { hw: number; f: number; b: number }

/** Minimal girth (m) that clears the base body at height y, before ease. */
function bodyGirth(y: number) {
  const pts: [number, number][] = [[1.45, 0.9], [1.3, 0.97], [1.2, 0.96], [1.07, 0.84], [0.95, 0.96], [0.88, 1.0], [0.7, 1.0], [0, 0.96]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [y0, g0] = pts[i], [y1, g1] = pts[i + 1];
    if (y <= y0 && y >= y1) return lerp(g0, g1, smoothstep(y0, y1, y));
  }
  return 0.96;
}
const smax = (a: number, b: number, k: number) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;

/** Quarter arc length of a superellipse with semi-axes (1, k), exponent n. */
function quarterArc(k: number, n: number) {
  let s = 0, px = 0, pz = k;
  const steps = 48;
  for (let i = 1; i <= steps; i++) {
    const g = (Math.PI / 2) * (i / steps);
    const x = Math.pow(Math.sin(g), 2 / n), z = k * Math.pow(Math.cos(g), 2 / n);
    s += Math.hypot(x - px, z - pz); px = x; pz = z;
  }
  return s;
}

export const xiOf = (g: number) => Math.sign(Math.sin(g)) * Math.pow(Math.abs(Math.sin(g)), 2 / N_EXP);
export const psiOf = (g: number) => Math.pow(Math.abs(Math.cos(g)), 2 / N_EXP);

export class Block {
  readonly spec: GarmentSpec;
  readonly ease: number; // cm
  readonly flare: number; // cm
  readonly length: number; // m
  readonly drop: number; // m
  readonly hps = HPS;
  readonly neckX = NECK_X;
  /** Natural shoulder point (top of the armhole) in the front view; widened a little for dropped shoulders. */
  readonly sp: [number, number];
  readonly yU: number;
  readonly aU: number;
  readonly zSeam = -0.006;
  readonly hemCB: number;
  readonly chestG: number;
  readonly hemG: number;
  readonly hwTop: number;
  readonly seed: number;
  readonly rib: boolean;
  /** Height of the rib hem band (0 without). The shell ends at hemCB + ribH. */
  readonly ribH: number;
  readonly slope: number;
  private table: Ring[] = [];
  private y0: number;
  private dy = 0.004;
  private kf: number;
  private kb: number;
  private unitPerimeter: number;

  constructor(spec: GarmentSpec) {
    this.spec = spec;
    this.ease = spec.body.ease;
    this.flare = spec.body.flare;
    this.length = spec.body.length / 100;
    this.drop = spec.body.shoulderDrop / 100;
    this.seed = hash32("atelier-garment:" + spec.type);
    this.slope = deg(21) + deg(5) * Math.min(1, this.drop / 0.1);
    const spx = SHOULDER_X + 0.22 * this.drop;
    // The shoulder line rounds down into the shoulder point (no corner where the sleeve cap starts).
    this.sp = [spx, HPS - (spx - NECK_X) * Math.tan(this.slope) - SHOULDER_ROUND];
    const sleeveless = spec.sleeve.length === 0;
    this.yU = HPS - (0.215 + 0.0016 * this.ease + 0.45 * this.drop + (sleeveless ? 0.018 : 0));
    this.hemCB = HPS - this.length;
    this.rib = spec.hem === "rib";
    this.ribH = this.rib ? clamp(0.055 + 0.0003 * this.ease, 0.05, 0.07) : 0;
    this.chestG = (96 + this.ease) / 100;
    this.hemG = Math.max(this.chestG + this.flare / 100, 0.78);
    this.kf = 0.7 - 0.0035 * this.ease;
    this.kb = this.kf + 0.04;
    this.unitPerimeter = 2 * (quarterArc(this.kf, N_EXP) + quarterArc(this.kb, N_EXP));
    this.hwTop = this.sp[0] + 0.065;
    this.y0 = this.hemCB - 0.2;
    const top = HPS + 0.1;
    const steps = Math.ceil((top - this.y0) / this.dy) + 1;
    // Build the wall rings first (girth below the underarm), then the upper rings.
    const wallHw = (y: number) => this.girth(y) / this.unitPerimeter;
    this.aU = wallHw(this.yU);
    for (let k = 0; k < steps; k++) {
      const y = this.y0 + k * this.dy;
      if (y <= this.yU) {
        const hw = wallHw(y);
        this.table.push({ hw, f: this.kf * hw, b: this.kb * hw });
      } else {
        const s = smoothstep(this.yU, this.yU + 0.075, y);
        const hw = lerp(this.aU, this.hwTop, s);
        const u = smoothstep(this.yU - 0.01, HPS - 0.045, y);
        const fU = this.kf * this.aU, bU = this.kb * this.aU;
        this.table.push({ hw, f: lerp(fU, 0.064, u), b: lerp(bU, 0.074, u) });
      }
    }
  }

  /** Garment girth (m) of the wall section at height y (below the underarm). */
  girth(y: number) {
    const C = this.chestG, H = this.hemG;
    const span = Math.max(0.05, this.yU - this.hemCB);
    const t = clamp((this.yU - y) / span, 0, 1);
    const suppression = Math.max(0, 0.06 - 0.003 * this.ease);
    let g: number;
    if (this.rib) {
      // Blousing: the body keeps its chest girth and gathers into the band.
      const bandTop = this.hemCB + this.ribH;
      const pull = smoothstep(bandTop + 0.07, bandTop, y);
      g = C + 0.012 * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) * (1 - pull) + (H + 0.016 - C) * pull;
      return Math.max(g, H + 0.012);
    }
    const flareCurve = H >= C ? Math.pow(t, 1.6) : smoothstep(0.15, 1, t);
    g = C + (H - C) * flareCurve - suppression * Math.exp(-(((y - 1.07) / 0.11) ** 2));
    return smax(g, bodyGirth(y) + 0.025, 0.03);
  }

  ring(y: number): Ring {
    const f = (y - this.y0) / this.dy;
    const i = clamp(Math.floor(f), 0, this.table.length - 2);
    const t = clamp(f - i, 0, 1);
    const a = this.table[i], b = this.table[i + 1];
    return { hw: lerp(a.hw, b.hw, t), f: lerp(a.f, b.f, t), b: lerp(a.b, b.b, t) };
  }
  hw(y: number) { return this.ring(y).hw; }

  /** Shoulder seam (ridge) height over |x|; flat over the neck, steep beyond the shoulder point. */
  ridge(x: number) {
    const ax = Math.abs(x);
    if (ax <= this.neckX) return HPS;
    if (ax <= this.sp[0]) return HPS - (ax - this.neckX) * Math.tan(this.slope) - SHOULDER_ROUND * smoothstep(this.sp[0] - 0.05, this.sp[0], ax) ** 2;
    return this.sp[1] - (ax - this.sp[0]) * Math.tan(deg(72));
  }
  capR(x: number) { return lerp(0.072, 0.05, smoothstep(this.neckX, this.sp[0], Math.abs(x))); }

  /** Hem height at |x| (shirt-tail curve rises towards the side seams). */
  hemY(x: number) {
    if (this.spec.hem !== "curved") return this.hemCB;
    const rise = Math.min(0.075, 0.1 * this.length);
    const xi = clamp(Math.abs(x) / this.hw(this.hemCB), 0, 1);
    return this.hemCB + rise * Math.pow(xi, 3);
  }

  private wallZ(side: 1 | -1, ax: number, y: number) {
    const r = this.ring(y);
    const xi = Math.min(1, ax / r.hw);
    const psi = Math.pow(Math.max(0, 1 - Math.pow(xi, N_EXP)), 1 / N_EXP);
    return side * (side > 0 ? r.f : r.b) * psi;
  }

  /** Depth of the front (+1) or back (−1) surface at front-view point (x, y), undisplaced. */
  zAt(side: 1 | -1, x: number, y: number) {
    const ax = Math.abs(x);
    const rho = this.capR(ax);
    const yb = this.ridge(ax) - rho;
    if (y <= yb) return this.wallZ(side, ax, y);
    const zw = this.wallZ(side, ax, yb);
    const t = Math.min(1, (y - yb) / rho);
    return this.zSeam + (zw - this.zSeam) * Math.sqrt(Math.max(0, 1 - t * t));
  }
  point(side: 1 | -1, x: number, y: number): V3 { return [x, y, this.zAt(side, x, y)]; }

  gammaOf(x: number, y: number) {
    const xi = clamp(Math.abs(x) / this.hw(y), 0, 1);
    return Math.sign(x) * Math.asin(Math.pow(xi, N_EXP / 2));
  }
  xOf(g: number, y: number) { return this.hw(y) * xiOf(g); }

  /** Outward unit normal of the undisplaced surface at (x, y), by finite differences in the regular (γ, y) parameter. */
  normal(side: 1 | -1, x: number, y: number): V3 {
    const g = this.gammaOf(x, y), h = 0.004, k = 0.002;
    const lim = Math.PI / 2;
    const g0 = Math.max(-lim, g - h), g1 = Math.min(lim, g + h);
    const P = (gg: number, yy: number) => this.point(side, this.xOf(gg, yy), yy);
    const du = sub(P(g1, y), P(g0, y));
    const dv = sub(P(g, y + k), P(g, y - k));
    let n = norm(cross(dv, du));
    const out: V3 = [x, 0, this.zAt(side, x, y)];
    if (n[0] * out[0] + n[2] * out[2] < 0 || (Math.abs(x) < 1e-6 && n[2] * side < 0)) n = [-n[0], -n[1], -n[2]];
    return n;
  }

  /** Global angle around the body: front γ ∈ [−π/2, π/2]; back continues through π (continuous at the side seams). */
  theta(side: 1 | -1, x: number, y: number) {
    const g = this.gammaOf(x, y);
    return side > 0 ? g : Math.sign(x || 1) * Math.PI - g;
  }

  /** Deterministic drape folds (m, along the normal), growing from the chest to the hem. */
  foldAmount(side: 1 | -1, x: number, y: number, stiffCF: boolean) {
    const top = this.yU - 0.05, bottom = this.hemCB + this.ribH;
    if (y >= top) return 0;
    const t = smoothstep(top, bottom, y);
    const amp = (0.0026 + 0.00015 * this.ease + 0.00011 * Math.max(0, this.flare)) * (this.rib ? 0.55 : 1);
    const th = this.theta(side, x, y);
    const r = this.folds;
    let f = 0;
    for (const w of r) f += w.a * Math.sin(w.m * th + w.p + w.k * (y - this.yU));
    let fade = 1;
    if (stiffCF && side > 0) fade = smoothstep(0.012, 0.07, Math.abs(x));
    return amp * t * fade * f;
  }
  private _folds?: { a: number; m: number; p: number; k: number }[];
  private get folds() {
    if (!this._folds) {
      const rnd = prng(this.seed);
      const base = Math.max(5, Math.round((this.chestG / 0.15) * (1 - 0.15 * smoothstep(20, 40, this.ease))));
      this._folds = [
        { a: 0.62, m: base, p: rnd() * 6.283, k: 2.2 * (rnd() - 0.5) },
        { a: 0.32, m: base + 3, p: rnd() * 6.283, k: 4.0 * (rnd() - 0.5) },
        { a: 0.22, m: base * 2 - 1, p: rnd() * 6.283, k: 6.0 * (rnd() - 0.5) },
      ];
    }
    return this._folds;
  }
}
