/**
 * Modules attached to the body block: edge finishing and linings, necklines (bands, collars, hood, lapels), closures
 * (placket, zip, buttons, wrap belt), pockets, rib hem band, cuffs and edge trim. Each module emits its 3D pieces into
 * its region and registers its front/back outline for the technical flats from the same curves.
 */
import type { GarmentRegion } from "@/contracts/garment";
import type { Block } from "./block";
import { N_EXP } from "./block";
import { add, clamp, cross, cumulative, dot, lerp, lerp3, madd, mirrorX, mul, norm, resample, smoothstep, sub, type V2, type V3 } from "./math";
import { box, liftPatch, resample2, revolve, shellAt } from "./parts";
import { edgeSamples, rollEdge, type EdgeSample, type Scene } from "./scene";
import type { SleevePlan } from "./sleeve";
import { buttonExt, gridNormals, offsetGrid, shellGrids, zipHalf, type Grid, type TorsoPlan } from "./torso";

const axisOut = (p: V3): V3 => [p[0], 0, p[2]];
const col = (g: Grid, i: number, from = 0, to = g.P.length - 1) => g.P.slice(from, to + 1).map((r) => r[i]);
const rowOf = (g: Grid, j: number) => g.P[j];

export interface Ctx {
  scene: Scene;
  b: Block;
  t: TorsoPlan;
  regions: Set<GarmentRegion>;
  sleeve: SleevePlan | null;
  sleeveRings: V3[][] | null;
}

/* ------------------------------------------------------------------ */
/* Linings, facings and rolled edges                                   */
/* ------------------------------------------------------------------ */

export function emitLiningAndEdges(c: Ctx) {
  const { scene, b, t, regions } = c;
  const s = b.spec;
  const r = t.edgeR;
  const lined = t.lined && regions.has("lining");
  if (lined) {
    for (const g of shellGrids(t)) {
      const L = offsetGrid(g, 2 * r);
      scene.grid("lining", L.P, L.UV, { group: "lining", ref: (p) => [0, p[1], 0], facing: "in" });
    }
  }
  const facingRegion: GarmentRegion = regions.has("lining") ? "lining" : "body";
  const trim = s.panels.edgeTrim && regions.has("trim");
  const roll = (region: GarmentRegion, e: EdgeSample[], depth: number, group: string, fr?: GarmentRegion) => {
    if (e.length < 2) return;
    if (trim && region !== "sleeves") binding(c, e, group);
    else rollEdge(scene, region, e, { r, depth: lined ? 0 : depth, group, facingRegion: fr });
  };
  // Hem (not for a rib band, which covers the shell's edge).
  if (!b.rib) {
    for (const g of shellGrids(t)) {
      const last = g.P.length - 1;
      roll(regionOfGrid(c, g), edgeSamples(rowOf(g, last), rowOf(g, last - 1), axisOut), 0.028, "shell");
    }
  }
  // Side vents (hem "split"): both edges of each vent are turned like the hem.
  if (t.vent) {
    for (const g of [t.strips.frontL, t.strips.frontR, t.strips.backL, t.strips.backR]) {
      const last = g.P[0].length - 1;
      const from = Math.max(1, t.vent.fromRow - 1);
      const edge = g.P.slice(from).map((r) => r[last]), inner = g.P.slice(from).map((r) => r[last - 1]);
      roll(regionOfGrid(c, g), edgeSamples(edge, inner, axisOut), 0.022, "shell");
    }
  }
  // Front edges of openings.
  const neckCovered = s.neckline !== "collarless";
  if (t.opening === "wrap" || t.opening === "open") {
    for (const g of [t.front.L, t.front.R]) {
      const from = neckCovered ? t.edgeStartRow : 0;
      const e = col(g, 0, from), inner = col(g, 1, from);
      roll("body", edgeSamples(e, inner, axisOut), 0.045, "shell", facingRegion);
    }
  } else if (t.opening === "buttons") {
    // The under front's hidden edge.
    const g = t.front.R;
    roll("body", edgeSamples(col(g, 0, t.edgeStartRow), col(g, 1, t.edgeStartRow), axisOut), 0.03, "shell", facingRegion);
  }
  // Collarless necklines get a rolled edge with a facing.
  if (s.neckline === "collarless" && t.opening !== "wrap" && t.opening !== "open") {
    for (const g of [t.front.L, t.front.R]) roll("body", edgeSamples(col(g, 0, 0, t.neckRows.front), col(g, 1, 0, t.neckRows.front), axisOut), 0.03, "shell", facingRegion);
  }
  if (s.neckline === "collarless") {
    for (const g of [t.back.L, t.back.R]) roll("body", edgeSamples(col(g, 0, 0, t.neckRows.back), col(g, 1, 0, t.neckRows.back), axisOut), 0.03, "shell", facingRegion);
  }
}

function regionOfGrid(c: Ctx, g: Grid): GarmentRegion {
  const t = c.t;
  const strips = [t.strips.frontL, t.strips.frontR, t.strips.backL, t.strips.backR];
  return strips.includes(g) && c.b.spec.panels.side ? "side-panels" : "body";
}

/** Edge binding (chapan trim): wraps the edge, 1.2 cm on the outside and inside. */
export function binding(c: Ctx, e: EdgeSample[], group: string) {
  const w = c.b.spec.type === "chapan" ? 0.017 : 0.012, r = c.t.edgeR + 0.0009;
  const profile: V2[] = [];
  profile.push([0.0004, w]);
  for (let k = 0; k <= 6; k++) {
    const phi = (Math.PI * k) / 6;
    profile.push([r * Math.cos(phi) - r + 0.0009, -r * Math.sin(phi)]);
  }
  profile.push([-2 * r + 0.0009 - 0.0004, w]);
  // Profile coordinates: (along normal, along b).
  const P = profile.map(([a, d]) => e.map((s) => add(s.p, add(mul(s.n, a), mul(s.b, d)))));
  // The binding's warp runs ALONG the edge (v = arc length along it, u = across the band), so a striped fabric
  // (atlas, adras) reads as a clean band instead of chopped stripes.
  const across = [0];
  for (let k = 1; k < profile.length; k++) across.push(across[k - 1] + Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]));
  const mid = across[Math.floor(profile.length / 2)];
  const UV = profile.map((_, k) => e.map((s) => [across[k] - mid, s.s] as V2));
  c.scene.grid("trim", P, UV, { group: group + ":trim", ref: (_p, j, i) => madd(e[i].p, e[i].n, -r), facing: "out" });
  // Flat: the visible band along the edge, in the view it faces (tubes such as sleeve ends show in both).
  const outerQ = e.map((s) => [s.p[0], s.p[1]] as V2);
  const innerQ = e.map((s) => [s.p[0] + s.b[0] * w, s.p[1] + s.b[1] * w] as V2);
  const poly = [...outerQ, ...innerQ.reverse()];
  const nz = e.reduce((acc, s) => acc + s.n[2], 0) / e.length;
  if (nz > -0.35) c.scene.shape("trim", "front", poly, 7.5);
  if (nz < 0.35) c.scene.shape("trim", "back", poly, 7.5);
}

/* ------------------------------------------------------------------ */
/* Closures                                                            */
/* ------------------------------------------------------------------ */

export function emitClosure(c: Ctx) {
  const { b, t } = c;
  if (t.opening === "buttons") placketAndButtons(c);
  else if (t.opening === "zip") zip(c);
  else if (t.opening === "wrap") wrapBelt(c);
  void b;
}

function placketAndButtons(c: Ctx) {
  const { b, t, scene } = c;
  const s = b.spec;
  const ext = buttonExt(b);
  const g = t.front.L;
  const from = t.edgeStartRow;
  const seam = g.Q.slice(from).map((r) => r[0]); // (ext, y) below the neckline
  const colsN = 4;
  const P: V3[][] = [], UV: V2[][] = [];
  for (let j = 0; j < seam.length; j++) {
    const y = seam[j][1];
    const row: V3[] = [], uv: V2[] = [];
    for (let i = 0; i <= colsN; i++) {
      const x = lerp(ext, -ext, i / colsN);
      const sh = shellAt(b, t, 1, x, y);
      const raise = 0.0009 * Math.sin((Math.PI / 2) * (i / colsN));
      row.push(i === 0 ? [...g.P[from + j][0]] as V3 : madd(sh.p, sh.n, raise));
      uv.push([x, 1.6 - (b.hps - y)]);
    }
    P.push(row); UV.push(uv);
  }
  // Placket runs top → hem: columns across. Transpose to rows across so edges are columns.
  scene.grid("placket", P, UV, { group: "placket", ref: (p) => [0, p[1], -0.05], facing: "out" });
  const free = P.map((r) => r[colsN]), inner = P.map((r) => r[colsN - 1]);
  rollEdge(scene, "placket", edgeSamples(free, inner, () => [0, 0, 1]), { r: 0.0016, depth: 0.03, group: "placket:edge", facingRegion: c.regions.has("lining") ? "lining" : "placket" });
  // Flat.
  const top = seam[0], bottom = seam[seam.length - 1];
  const poly: V2[] = [[ext, top[1]], [-ext, top[1] + 0.0005], [-ext, bottom[1]], [ext, bottom[1]]];
  scene.shape("placket", "front", poly, 7);
  scene.line("stitch", "front", "placket", [[ext - 0.003, top[1] - 0.003], [ext - 0.003, bottom[1] + 0.003]]);
  scene.line("stitch", "front", "placket", [[-ext + 0.003, top[1] - 0.003], [-ext + 0.003, bottom[1] + 0.003]]);
  // Buttons.
  const big = s.type === "coat";
  const radius = big ? 0.0115 : s.type === "shirt" ? 0.0058 : 0.0092;
  const yTop = s.neckline === "lapel" ? top[1] - 0.008 : top[1] - (s.type === "shirt" ? 0.045 : 0.03);
  const yBottom = s.neckline === "lapel" ? Math.max(bottom[1] + 0.2, top[1] - (s.type === "coat" ? 0.36 : 0.22)) : bottom[1] + (s.type === "shirt" ? 0.12 : 0.09);
  const count = Math.max(2, Math.round((yTop - yBottom) / (s.type === "shirt" ? 0.088 : big ? 0.11 : 0.085)) + 1);
  const pos: number[] = [];
  for (let k = 0; k < count; k++) pos.push(lerp(yTop, yBottom, count === 1 ? 0 : k / (count - 1)));
  if (s.type === "shirt" && (s.neckline === "shirt-collar" || s.neckline === "stand")) pos.unshift(b.hps - 0.03);
  for (const y of pos) {
    const x = 0;
    const sh = shellAt(b, t, 1, x, y);
    const base = madd(sh.p, sh.n, 0.0012);
    const th = big ? 0.0034 : 0.0024;
    const profile: V2[] = [[radius * 0.86, 0], [radius, th * 0.25], [radius, th * 0.65], [radius * 0.9, th], [radius * 0.55, th * 0.9], [radius * 0.2, th * 0.85]];
    revolve(scene, "hardware", base, sh.n, profile, 20, "button");
    const circle: V2[] = Array.from({ length: 24 }, (_, k) => [x + radius * Math.cos((2 * Math.PI * k) / 24), y + radius * Math.sin((2 * Math.PI * k) / 24)] as V2);
    scene.shape("hardware", "front", circle, 11);
    scene.line("button", "front", "placket", circle, true);
  }
}

function zip(c: Ctx) {
  const { b, t, scene } = c;
  const s = b.spec;
  const g = t.front.L;
  const from = t.edgeStartRow;
  const seam = g.Q.slice(from).map((r) => r[0]);
  const teeth = 0.0042;
  const collarTop = s.neckline === "stand" ? (s.type === "jacket" ? 0.042 : 0.033) : s.neckline === "shirt-collar" ? 0.028 : 0;
  // Tapes (placket region), both sides.
  for (const mirror of [false, true]) {
    const P: V3[][] = [], UV: V2[][] = [];
    for (let j = 0; j < seam.length; j++) {
      const y = seam[j][1];
      const row: V3[] = [], uv: V2[] = [];
      for (let i = 0; i <= 2; i++) {
        const x = lerp(zipHalf, teeth, i / 2);
        const sh = shellAt(b, t, 1, x, y);
        const p = i === 0 ? [...g.P[from + j][0]] as V3 : madd(sh.p, sh.n, 0.0005 * i);
        row.push(mirror ? mirrorX(p) : p); uv.push([mirror ? -x : x, 1.6 - (b.hps - y)]);
      }
      P.push(row); UV.push(uv);
    }
    scene.grid("placket", P, UV, { group: "zip:tape", ref: (p) => [0, p[1], -0.05], facing: "out" });
  }
  // Teeth: a raised, finely scalloped strip on the centre front (hardware), up into the collar.
  const yTop = seam[0][1] + collarTop - 0.004, yBot = seam[seam.length - 1][1] + 0.004;
  const n = Math.max(8, Math.round((yTop - yBot) / 0.0032));
  const rowsT: V3[][] = [];
  const prof: [number, number][] = [[-teeth, 0.0006], [-teeth * 0.8, 0.0022], [0, 0.0028], [teeth * 0.8, 0.0022], [teeth, 0.0006]];
  for (const [xo, h] of prof) {
    const r: V3[] = [];
    for (let k = 0; k <= n; k++) {
      const y = lerp(yTop, yBot, k / n);
      const inCollar = y > seam[0][1];
      const sh = inCollar ? { p: [xo, y, b.zAt(1, 0, seam[0][1]) + 0.0035 + (y - seam[0][1]) * -0.25] as V3, n: [0, 0, 1] as V3 } : shellAt(b, t, 1, xo, y);
      const tooth = 0.00045 * Math.cos((k % 2) * Math.PI) * (Math.abs(xo) > 0.001 ? 1 : 0.3);
      r.push(madd(sh.p, sh.n, h + tooth));
    }
    rowsT.push(r);
  }
  scene.grid("hardware", rowsT, rowsT.map((r) => r.map((p) => [p[0], p[1]] as V2)), { group: "zip:teeth", ref: (p) => [0, p[1], -0.05], facing: "out" });
  // Slider and pull tab near the top.
  const ys = yTop - 0.012;
  const shs = ys > seam[0][1] ? { p: [0, ys, b.zAt(1, 0, seam[0][1]) + 0.004] as V3, n: [0, 0, 1] as V3 } : shellAt(b, t, 1, 0, ys);
  const up: V3 = [0, 1, 0];
  const side = norm(cross(up, shs.n));
  box(scene, "hardware", madd(shs.p, shs.n, 0.0045), side, up, shs.n, [0.011, 0.016, 0.004], "zip:slider");
  box(scene, "hardware", madd(madd(shs.p, shs.n, 0.0062), up, -0.021), side, up, shs.n, [0.008, 0.026, 0.0018], "zip:tab");
  // Flats.
  scene.shape("placket", "front", [[zipHalf, seam[0][1]], [-zipHalf, seam[0][1]], [-zipHalf, seam[seam.length - 1][1]], [zipHalf, seam[seam.length - 1][1]]], 7);
  scene.shape("hardware", "front", [[-0.006, ys + 0.008], [0.006, ys + 0.008], [0.004, ys - 0.034], [-0.004, ys - 0.034]], 11);
  scene.line("zip", "front", "placket", [[0, yTop], [0, yBot]]);
  scene.line("stitch", "front", "body", [[zipHalf + 0.005, seam[0][1] - 0.003], [zipHalf + 0.005, seam[seam.length - 1][1] + 0.003]]);
  scene.line("stitch", "front", "body", [[-zipHalf - 0.005, seam[0][1] - 0.003], [-zipHalf - 0.005, seam[seam.length - 1][1] + 0.003]]);
}

function wrapBelt(c: Ctx) {
  // A wrap closes with a tie at the wrap point (no waist band): a small knot and two hanging cords.
  const { b, t, scene } = c;
  const w = t.frontEdgeX(b.hps - 0.4);
  const y = t.neckFront[t.neckFront.length - 1][1];
  const sh = shellAt(b, t, 1, w + 0.004, y);
  const up: V3 = [0, 1, 0];
  const tx = norm(cross(up, sh.n));
  const knot = madd(sh.p, sh.n, 0.006);
  revolve(scene, "body", madd(knot, sh.n, -0.004), sh.n, [[0.0085, 0], [0.0125, 0.004], [0.0118, 0.009], [0.008, 0.0125], [0.003, 0.0135]], 16, "tie:knot");
  const cords: V2[][] = [];
  for (const [dx, length, sway] of [[-0.006, 0.19, -0.022], [0.007, 0.155, 0.018]] as const) {
    const path: V3[] = [];
    for (let k = 0; k <= 14; k++) {
      const u = k / 14;
      const yy = y - 0.006 - length * u;
      const xx = w + 0.004 + dx + sway * Math.sin(u * 1.6);
      const s2 = shellAt(b, t, 1, xx, yy);
      path.push(madd(s2.p, s2.n, 0.0075 + 0.003 * u));
    }
    tube(c, "body", path, 0.0036, "tie:cord");
    cords.push(path.map((p) => [p[0], p[1]] as V2));
  }
  // Flat: knot + cords on the body.
  const knotQ: V2 = [knot[0], knot[1]];
  scene.shape("body", "front", Array.from({ length: 16 }, (_, k) => [knotQ[0] + 0.012 * Math.cos((2 * Math.PI * k) / 16), knotQ[1] + 0.01 * Math.sin((2 * Math.PI * k) / 16)] as V2), 7.5);
  for (const cord of cords) {
    const left = cord.map(([x, yy]) => [x - 0.0035, yy] as V2), right = cord.map(([x, yy]) => [x + 0.0035, yy] as V2);
    scene.shape("body", "front", [...left, ...right.reverse()], 7.5);
  }
}

/** A round cord along a polyline. */
export function tube(c: Ctx, region: GarmentRegion, path: V3[], radius: number, group: string) {
  const segs = 8;
  const rows: V3[][] = [];
  const frames = path.map((p, i) => {
    const tan = norm(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
    const ref: V3 = Math.abs(tan[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = norm(cross(tan, ref)), v = cross(tan, u);
    return { u, v };
  });
  for (let k = 0; k <= segs; k++) {
    const a = (2 * Math.PI * k) / segs;
    rows.push(path.map((p, i) => add(p, add(mul(frames[i].u, radius * Math.cos(a)), mul(frames[i].v, radius * Math.sin(a))))));
  }
  const UV = rows.map((r, k) => { const cum = cumulative(r); return r.map((_, i) => [cum[i], k * ((2 * Math.PI * radius) / segs)] as V2); });
  c.scene.grid(region, rows, UV, { group, ref: (_p, _j, i) => path[i], facing: "out" });
}

/* ------------------------------------------------------------------ */
/* Pockets                                                             */
/* ------------------------------------------------------------------ */

export function emitPockets(c: Ctx) {
  const { b, t } = c;
  const s = b.spec;
  const hem = b.hemCB + b.ribH;
  if (s.pockets.chest === "patch") patch(c, [0.1, b.hps - 0.205], s.type === "shirt" ? 0.112 : 0.12, s.type === "shirt" ? 0.128 : 0.14, 1);
  if (s.pockets.chest === "welt") welt(c, [0.105, b.hps - 0.2], 0.11, 0.022, -0.07, 1);
  // Hip pockets stay inside the front panel (clear of the side strip and of the front edge/placket).
  const yHip = hem + 0.17;
  const panel = b.xOf(Math.PI / 2 - 0.45, yHip);
  const edge = t.opening === "pullover" ? 0 : Math.abs(t.frontEdgeX(yHip)) + 0.035;
  const fit = (want: number) => Math.max(0.08, Math.min(want, panel - edge - 0.02));
  const centre = (w: number) => Math.min(0.125, (edge + panel) / 2 + 0.005, panel - w / 2 - 0.01);
  if (s.pockets.hip === "patch") { const w = fit(0.16); for (const sx of [1, -1] as const) patch(c, [centre(w) * sx, hem + 0.16], w, w * 1.08, sx); }
  if (s.pockets.hip === "welt") { const w = fit(0.15); for (const sx of [1, -1] as const) welt(c, [centre(w) * sx, hem + 0.19], w, 0.024, 0.18 * sx, sx); }
  if (s.pockets.hip === "kangaroo") kangaroo(c);
  void t;
}

function rect(cx: number, cy: number, w: number, h: number, round: number): V2[] {
  const out: V2[] = [];
  const hw = w / 2;
  out.push([cx - hw, cy + h / 2], [cx + hw, cy + h / 2]);
  const steps = 5;
  for (let k = 0; k <= steps; k++) { const a = (Math.PI / 2) * (k / steps); out.push([cx + hw - round + round * Math.cos(a), cy - h / 2 + round - round * Math.sin(a)]); }
  for (let k = 0; k <= steps; k++) { const a = Math.PI / 2 + (Math.PI / 2) * (k / steps); out.push([cx - hw + round + round * Math.cos(a), cy - h / 2 + round - round * Math.sin(a)]); }
  return out;
}

function pocketSolid(c: Ctx, outline: V2[], raise: number, side: 1 | -1, openTop: boolean) {
  const { b, t, scene } = c;
  const o = resample2([...outline, outline[0]], 48).slice(0, 48);
  const { P, Q } = liftPatch(b, t, side, o, raise, 5);
  const closed = P.map((r) => [...r, r[0]]);
  const UV = Q.map((r) => [...r, r[0]].map(([x, y]) => [x, y] as V2));
  scene.grid("pockets", closed, UV, { group: "pocket", ref: (p) => [0, p[1], 0], facing: "out" });
  // Wall from the panel edge down to the shell (thickness), except the opening along the top.
  const base = o.map((q) => shellAt(b, t, side, q[0], q[1]).p);
  const top = P[0];
  const W: V3[][] = [[...top, top[0]], [...base, base[0]].map((p, i) => lerp3(p, [...top, top[0]][i], 0.15))];
  scene.grid("pockets", W, W.map((r, k) => r.map((_, i) => [i * 0.005, k * 0.003] as V2)), { group: "pocket:wall", ref: (p) => [0, p[1], 0], facing: "out" });
  void openTop;
  return { o };
}

function patch(c: Ctx, centre: V2, w: number, h: number, side: 1 | -1) {
  const o = rect(centre[0], centre[1], w, h, Math.min(w, h) * 0.12);
  pocketSolid(c, o, 0.0028, 1, true);
  c.scene.shape("pockets", "front", o, 7);
  c.scene.line("stitch", "front", "pockets", insetPath(o, 0.003), true);
  void side;
}

function welt(c: Ctx, centre: V2, w: number, h: number, angle: number, side: 1 | -1) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const pts: V2[] = [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]].map(([x, y]) => [centre[0] + x * ca - y * sa, centre[1] + x * sa + y * ca] as V2);
  pocketSolid(c, pts, 0.0024, 1, false);
  c.scene.shape("pockets", "front", pts, 7);
  c.scene.line("stitch", "front", "pockets", insetPath(pts, 0.002), true);
  void side;
}

function kangaroo(c: Ctx) {
  const { b, t } = c;
  const bottom = b.hemCB + b.ribH + (b.rib ? 0.014 : 0.03);
  const top = bottom + 0.2;
  const wb = Math.min(0.17, b.hw(bottom) * 0.75), wt = wb * 0.7;
  const halves: V2[][] = [];
  const zipGap = t.opening === "zip" ? zipHalf + 0.004 : 0;
  const o: V2[] = [];
  o.push([-wt, top], [wt, top]);
  for (let k = 0; k <= 10; k++) { const u = k / 10; o.push([lerp(wt, wb, u) + 0.035 * Math.sin(Math.PI * u), lerp(top, bottom, u)]); }
  o.push([-wb, bottom]);
  for (let k = 10; k >= 0; k--) { const u = k / 10; o.push([-(lerp(wt, wb, u) + 0.035 * Math.sin(Math.PI * u)), lerp(top, bottom, u)]); }
  if (zipGap > 0) {
    halves.push(o.filter((p) => p[0] >= zipGap).concat([[zipGap, bottom], [zipGap, top]]));
    halves.push(o.filter((p) => p[0] <= -zipGap).concat([[-zipGap, top], [-zipGap, bottom]]));
  } else halves.push(o);
  for (const h of halves) {
    const ordered = h;
    pocketSolid(c, ordered, 0.003, 1, true);
    c.scene.shape("pockets", "front", ordered, 7);
    c.scene.line("stitch", "front", "pockets", insetPath(ordered, 0.004), true);
  }
}

function insetPath(o: V2[], d: number): V2[] {
  const cx = o.reduce((s, p) => s + p[0], 0) / o.length, cy = o.reduce((s, p) => s + p[1], 0) / o.length;
  return o.map(([x, y]) => {
    const dx = cx - x, dy = cy - y, l = Math.hypot(dx, dy) || 1;
    return [x + (dx / l) * d, y + (dy / l) * d] as V2;
  });
}

/* ------------------------------------------------------------------ */
/* Rib hem band                                                        */
/* ------------------------------------------------------------------ */

export function emitHemBand(c: Ctx) {
  const { b, t, scene } = c;
  if (!b.rib) return;
  const y0 = b.hemCB, y1 = b.hemCB + b.ribH;
  const n = 160, rowsN = 6;
  const g = b.hemG + 0.012;
  // The band ring: the shell's section scaled to the band girth.
  const ringAt = (y: number, extra: number): V3[] => {
    const r = b.ring(y);
    const pts: V3[] = [];
    for (let i = 0; i <= n; i++) {
      const th = (2 * Math.PI * i) / n - Math.PI / 2;
      const front = Math.cos(th) >= 0;
      const xi = Math.sign(Math.sin(th)) * Math.pow(Math.abs(Math.sin(th)), 2 / N_EXP);
      const psi = Math.pow(Math.abs(Math.cos(th)), 2 / N_EXP);
      pts.push([r.hw * xi, y, (front ? r.f : -r.b) * psi]);
    }
    const len = cumulative(pts).at(-1)!;
    const k = (g + extra) / len;
    return pts.map((p, i) => {
      const rib = 0.00045 * Math.cos(i * Math.PI * 0.999 * 1.0);
      const q: V3 = [p[0] * k, y, p[2] * k];
      return madd(q, norm([q[0], 0, q[2]]), rib);
    });
  };
  const outer: V3[][] = [];
  for (let k = 0; k <= rowsN; k++) outer.push(ringAt(lerp(y0, y1, k / rowsN), 0.004 * smoothstep(0.6, 1, k / rowsN)));
  const UV = outer.map((r, k) => { const cum = cumulative(r); return r.map((_, i) => [cum[i] - cum[n] / 2, (y1 - y0) * (1 - k / rowsN)] as V2); });
  scene.grid("hem-band", outer, UV, { group: "band", ref: (p) => [0, p[1], 0], facing: "out", wrap: false });
  // Bottom fold and inner layer.
  const inner = outer.map((r) => r.map((p) => madd(p, norm([p[0], 0, p[2]]), -0.0034)));
  scene.grid("hem-band", inner, UV, { group: "band:in", ref: (p) => [0, p[1], 0], facing: "in" });
  const fold: V3[][] = [];
  for (let k = 0; k <= 4; k++) {
    const a = (Math.PI * k) / 4;
    fold.push(outer[0].map((p, i) => {
      const o = norm([p[0], 0, p[2]]);
      return add(lerp3(p, inner[0][i], 0.5), add(mul(o, 0.0017 * Math.cos(a)), [0, -0.0017 * Math.sin(a), 0]));
    }));
  }
  scene.grid("hem-band", fold, fold.map((r) => r.map((p) => [p[0], p[1]] as V2)), { group: "band:fold", ref: (p) => [0, p[1] + 0.01, 0], facing: "out" });
  // Flats: band seen from front and back.
  const hwB = (y: number) => Math.max(...ringAt(y, 0).map((p) => p[0]));
  const poly: V2[] = [[-hwB(y1), y1], [hwB(y1), y1], [hwB(y0), y0], [-hwB(y0), y0]];
  scene.shape("hem-band", "front", poly, 3);
  scene.shape("hem-band", "back", poly, 3);
  for (const v of ["front", "back"] as const) {
    for (let k = 1; k < 18; k++) {
      const x = lerp(-hwB(y0), hwB(y0), k / 18);
      scene.line("stitch", v, "hem-band", [[x, y0 + 0.006], [x, y1 - 0.006]]);
    }
  }
  void t;
}

/* ------------------------------------------------------------------ */
/* Sleeve ends and cuffs                                               */
/* ------------------------------------------------------------------ */

export function emitSleeveEnds(c: Ctx, rings: V3[][]) {
  const { b, scene, regions } = c;
  const sp = c.sleeve!;
  const s = b.spec;
  const k = sp.last;
  const end = rings[k], prev = rings[k - 1];
  const cuff = sp.cuff;
  const { a } = sp.axis(sp.d[k]);
  const trim = s.panels.edgeTrim && regions.has("trim");
  for (const mirror of [false, true]) {
    const E = mirror ? end.map(mirrorX) : end, Pv = mirror ? prev.map(mirrorX) : prev;
    const ax: V3 = mirror ? [-a[0], a[1], a[2]] : a;
    const centre = mul(E.reduce((acc, p) => add(acc, p), [0, 0, 0] as V3), 1 / E.length);
    const out = (p: V3) => { const d = sub(p, centre); return madd(d, ax, -dot(d, ax)); };
    const closedE = [...E, E[0]], closedP = [...Pv, Pv[0]];
    if (cuff.kind === "none" || s.sleeve.length === 0) {
      const es = edgeSamples(closedE, closedP, out);
      if (trim) binding(c, es, "sleeve-end");
      else rollEdge(scene, s.sleeve.length === 0 ? "body" : "sleeves", es, { r: c.t.edgeR, depth: 0.03, group: "sleeve:end" });
      continue;
    }
    // Tube cuffs (band/rib) start just inside the sleeve end; turn-ups sit on the outside of the end.
    const M = 48;
    const rings2: V3[][] = [];
    const len = cuff.length;
    const turn = cuff.kind === "turn-up";
    const d0 = sp.d[k];
    const steps = 6;
    for (let r = 0; r <= steps; r++) {
      const d = turn ? d0 - len + (len * r) / steps : d0 - 0.008 + ((len + 0.008) * r) / steps;
      const f = sp.axis(Math.min(d, sp.end + len));
      const rad = turn ? sp.radius(d) + 0.0045 : cuff.radius + (r === 0 ? -0.002 : 0);
      const ring: V3[] = [];
      for (let i = 0; i <= M; i++) {
        const ph = (2 * Math.PI * i) / M;
        const rib = cuff.kind === "rib" ? 0.0005 * Math.cos(ph * 36) : 0;
        let o = f.o, nn = f.n, cc = f.c;
        if (mirror) { o = [-o[0], o[1], o[2]]; nn = [-nn[0], nn[1], nn[2]]; cc = mirrorX(cc); }
        ring.push(add(cc, add(mul(o, (rad + rib) * Math.cos(ph)), mul(nn, (rad + rib) * Math.sin(ph)))));
      }
      rings2.push(ring);
    }
    const UV = rings2.map((r, j) => { const cum = cumulative(r); return r.map((_, i) => [cum[i], j * (len / steps)] as V2); });
    const ref = (p: V3) => { const f = sp.axis(sp.d[k]); return mirror ? mirrorX(f.c) : f.c; };
    void ref;
    const refAxis = (p: V3) => { const cc = mirror ? mirrorX(sp.axis(sp.d[k]).c) : sp.axis(sp.d[k]).c; return add(cc, mul(ax, dot(sub(p, cc), ax))); };
    scene.grid("cuffs", rings2, UV, { group: "cuff", ref: refAxis, facing: "out" });
    const inner = rings2.map((r) => r.map((p) => { const q = refAxis(p); return lerp3(p, q, 0.0036 / Math.max(0.001, Math.hypot(...sub(p, q)))); }));
    scene.grid("cuffs", inner, UV, { group: "cuff:in", ref: refAxis, facing: "in" });
    // Rolled ends.
    const lastO = rings2[steps], lastI = inner[steps];
    const fold: V3[][] = [];
    for (let q = 0; q <= 4; q++) {
      const ang = (Math.PI * q) / 4;
      fold.push(lastO.map((p, i) => add(lerp3(p, lastI[i], 0.5), add(mul(norm(sub(p, lastI[i])), 0.0018 * Math.cos(ang)), mul(ax, (turn ? -1 : 1) * 0.0018 * Math.sin(ang))))));
    }
    scene.grid("cuffs", fold, fold.map((r) => r.map((p) => [p[0], p[1]] as V2)), { group: "cuff:fold", ref: refAxis, facing: "out" });
    if (turn) {
      // The fold at the bottom of a turn-up joins the sleeve's end.
      const es = edgeSamples(closedE, closedP, out);
      rollEdge(scene, "cuffs", es, { r: 0.0024, depth: 0, group: "cuff:turn" });
      const top = rings2[0], topIn = inner[0];
      const f2: V3[][] = [];
      for (let q = 0; q <= 4; q++) {
        const ang = (Math.PI * q) / 4;
        f2.push(top.map((p, i) => add(lerp3(p, topIn[i], 0.5), add(mul(norm(sub(p, topIn[i])), 0.0018 * Math.cos(ang)), mul(ax, -0.0018 * Math.sin(ang))))));
      }
      scene.grid("cuffs", f2, f2.map((r) => r.map((p) => [p[0], p[1]] as V2)), { group: "cuff:fold", ref: refAxis, facing: "out" });
    }
    // Flat outline (front view): silhouette of the cuff tube.
    const sil = tubeSilhouette(rings2);
    const g = -(Math.atan2(ax[0], -ax[1]) * 180) / Math.PI;
    scene.shape("cuffs", "front", sil, 6, g);
    scene.shape("cuffs", "back", sil, 6, g);
  }
}

/** Front-view outline of a tube: per ring the two extreme points across its projected axis. */
export function tubeSilhouette(rings: V3[][]): V2[] {
  const left: V2[] = [], right: V2[] = [];
  const c0 = centroid2(rings[0]), c1 = centroid2(rings[rings.length - 1]);
  const ax: V2 = [c1[0] - c0[0], c1[1] - c0[1]];
  const l = Math.hypot(ax[0], ax[1]) || 1;
  const perp: V2 = [-ax[1] / l, ax[0] / l];
  for (const r of rings) {
    let lo = Infinity, hi = -Infinity, pl: V2 = [0, 0], ph: V2 = [0, 0];
    for (const p of r) {
      const d = p[0] * perp[0] + p[1] * perp[1];
      if (d < lo) { lo = d; pl = [p[0], p[1]]; }
      if (d > hi) { hi = d; ph = [p[0], p[1]]; }
    }
    left.push(pl); right.push(ph);
  }
  return [...left, ...right.reverse()];
}
function centroid2(r: V3[]): V2 {
  let x = 0, y = 0;
  for (const p of r) { x += p[0]; y += p[1]; }
  return [x / r.length, y / r.length];
}

/* ------------------------------------------------------------------ */
/* Edge trim (front edges + back neck + hem) — chapan binding           */
/* ------------------------------------------------------------------ */

/** Sleeveless armholes and dropped stubs get a rolled edge; called when the garment has no sleeves. */
export function emitArmholeEdge(c: Ctx, rings: V3[][] | null) {
  const { scene, t, b } = c;
  const ring = rings && rings.length > 1 ? rings[rings.length - 1] : t.armhole;
  const prev = rings && rings.length > 1 ? rings[rings.length - 2] : null;
  for (const mirror of [false, true]) {
    const E = mirror ? ring.map(mirrorX) : ring;
    const centre = mul(E.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / E.length);
    let inner: V3[];
    if (prev) inner = (mirror ? prev.map(mirrorX) : prev);
    else inner = E.map((p) => lerp3(p, [0, p[1], p[2]], 0.04));
    const es = edgeSamples([...E, E[0]], [...inner, inner[0]], (p) => sub(p, centre));
    const trim = b.spec.panels.edgeTrim && c.regions.has("trim");
    if (trim) binding(c, es, "armhole");
    else rollEdge(scene, "body", es, { r: t.edgeR, depth: 0.025, group: "armhole", facingRegion: c.regions.has("lining") ? "lining" : "body" });
  }
}

export { gridNormals, resample, lerp3 };
