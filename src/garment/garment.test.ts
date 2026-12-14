import { describe, expect, it } from "vitest";
import { validateBytes } from "gltf-validator";
import {
  CHEST_POCKETS, CLOSURES, CUFFS, GARMENT_REGIONS, GARMENT_RULES, GARMENT_TYPES, HEMS, HIP_POCKETS, NECKLINES,
  garmentIssues, normalizeGarmentSpec, presetFor, regionsFor, type GarmentSpec,
} from "@/contracts/garment";
import { makePartId } from "@/lib/design-state";
import { processAsset } from "@/three/server/process-asset";
import { Block } from "./block";
import { buildGarment, buildGarmentGlb, carryOverrides, drawFlat, measurementsFor } from "./index";
import { planSleeve } from "./sleeve";
import { buildTorso } from "./torso";
import { prng } from "./math";

/** A deterministic sweep of normalised specs across every type and option. */
function sweep(count: number): GarmentSpec[] {
  const rnd = prng(20261213);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
  const out: GarmentSpec[] = [];
  for (let k = 0; k < count; k++) {
    const type = GARMENT_TYPES[k % GARMENT_TYPES.length];
    const rule = GARMENT_RULES[type];
    const raw: GarmentSpec = {
      ...presetFor(type),
      body: {
        length: rule.length[0] + rnd() * (rule.length[1] - rule.length[0]),
        ease: rnd() * 44,
        flare: -8 + rnd() * 48,
        shoulderDrop: rnd() * 14,
      },
      neckline: pick(NECKLINES),
      sleeve: { length: rule.sleeveLength[0] + rnd() * (rule.sleeveLength[1] - rule.sleeveLength[0]), width: 2 + rnd() * 22, cuff: pick(CUFFS) },
      closure: pick(CLOSURES),
      hem: pick(HEMS),
      pockets: { chest: pick(CHEST_POCKETS), hip: pick(HIP_POCKETS) },
      panels: { yoke: rnd() < 0.4, side: rnd() < 0.4, sleeveStripe: rnd() < 0.4, edgeTrim: rnd() < 0.4 },
    };
    out.push(normalizeGarmentSpec(raw));
  }
  return out;
}

function checkMesh(spec: GarmentSpec) {
  const mesh = buildGarment(spec);
  expect(mesh.regions.map((r) => r.region)).toEqual(regionsFor(spec));
  let triangles = 0;
  for (const r of mesh.regions) {
    expect(r.indices.length).toBeGreaterThan(0);
    triangles += r.indices.length / 3;
    const count = r.positions.length / 3;
    expect(r.normals.length).toBe(count * 3);
    expect(r.uvs.length).toBe(count * 2);
    for (let i = 0; i < r.positions.length; i++) if (!Number.isFinite(r.positions[i])) throw new Error(`${r.region}: non-finite position`);
    for (let i = 0; i < r.uvs.length; i++) if (!Number.isFinite(r.uvs[i])) throw new Error(`${r.region}: non-finite uv`);
    for (let i = 0; i < count; i++) {
      const l = Math.hypot(r.normals[i * 3], r.normals[i * 3 + 1], r.normals[i * 3 + 2]);
      if (Math.abs(l - 1) > 1e-4) throw new Error(`${r.region}: normal length ${l}`);
    }
    for (const i of r.indices) if (i >= count) throw new Error(`${r.region}: index out of range`);
  }
  expect(triangles).toBeLessThanOrEqual(60_000);
  return { mesh, triangles };
}

describe("garment engine", () => {
  it.each(GARMENT_TYPES)("builds the %s preset with exactly regionsFor(spec)", (type) => {
    const spec = presetFor(type);
    expect(garmentIssues(spec)).toEqual([]);
    const { mesh } = checkMesh(spec);
    // Hip-length bounds in the same space as the library shirt (y-up, metres, centred).
    expect(mesh.bounds.max[1]).toBeGreaterThan(1.42);
    expect(mesh.bounds.max[1]).toBeLessThan(type === "hoodie" ? 1.9 : 1.62);
    expect(Math.abs(mesh.bounds.max[0] + mesh.bounds.min[0])).toBeLessThan(0.02);
  });

  it("builds a sweep of normalised specs (all types and options)", () => {
    for (const spec of sweep(70)) {
      expect(garmentIssues(spec)).toEqual([]);
      checkMesh(spec);
    }
  });

  it("is deterministic: the same spec gives byte-identical GLB bytes", () => {
    for (const type of GARMENT_TYPES) {
      const a = buildGarmentGlb(presetFor(type));
      const b = buildGarmentGlb(structuredClone(presetFor(type)));
      expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    }
  });

  it("writes a valid glTF 2.0 binary (gltf-validator: 0 errors)", async () => {
    for (const spec of [...GARMENT_TYPES.map(presetFor), ...sweep(14)]) {
      const report = await validateBytes(buildGarmentGlb(spec), { format: "glb", maxIssues: 50, writeTimestamp: false });
      const errors = report.issues.messages.filter((m) => m.severity === 0);
      expect(errors, JSON.stringify(errors.slice(0, 3))).toEqual([]);
    }
  });

  it("keeps region names through the server asset pipeline (processAsset)", async () => {
    for (const spec of [...GARMENT_TYPES.map(presetFor), ...sweep(7)]) {
      const { manifest } = await processAsset(buildGarmentGlb(spec), { kind: "garment", filename: "generated.glb" });
      const regions = regionsFor(spec);
      expect(manifest.parts.map((p) => p.name)).toEqual(regions);
      expect(manifest.parts.map((p) => p.id)).toEqual(regions.map((r, i) => makePartId(i, r)));
      expect(manifest.parts.every((p) => p.triangles > 0 && p.hasUVs)).toBe(true);
    }
  });

  it("draws flats with one closed path per region (front: every region; back: no duplicates)", () => {
    for (const spec of [...GARMENT_TYPES.map(presetFor), ...sweep(21)]) {
      const regions = regionsFor(spec);
      const front = drawFlat(spec, "front");
      expect(front.regions.map((r) => r.region).sort()).toEqual([...regions].sort());
      const back = drawFlat(spec, "back");
      expect(new Set(back.regions.map((r) => r.region)).size).toBe(back.regions.length);
      expect(back.regions.map((r) => r.region)).toContain("body");
      for (const view of [front, back]) {
        expect(view.viewBox).toMatch(/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/);
        for (const r of view.regions) {
          expect(r.d).toMatch(/^M/);
          expect(r.d.trim().endsWith("Z")).toBe(true);
          expect(r.d).not.toMatch(/NaN|Infinity/);
        }
        for (const d of view.details) expect(d.d).not.toMatch(/NaN|Infinity/);
      }
    }
  });

  it("returns the flat extras: pieces (union = d), grain on sleeves, region-tagged details, bbox, insides", () => {
    for (const spec of [...GARMENT_TYPES.map(presetFor), ...sweep(14)]) {
      const regions = regionsFor(spec);
      for (const view of ["front", "back"] as const) {
        const f = drawFlat(spec, view);
        for (const r of f.regions) {
          expect(r.pieces.length).toBeGreaterThan(0);
          expect(r.pieces.map((p) => p.d).join(" ")).toBe(r.d);
          expect(f.bbox[r.region]).toHaveLength(4);
          expect(r.d).toMatch(/^[MLZ0-9 .-]+$/); // absolute commands only
        }
        for (const d of f.details) expect(regions).toContain(d.region);
        for (const i of f.insides) { expect(regions).toContain(i.region); expect(i.d.trim().endsWith("Z")).toBe(true); }
        const sleeves = f.regions.find((r) => r.region === "sleeves");
        if (sleeves) {
          expect(sleeves.pieces).toHaveLength(2);
          expect(sleeves.pieces.every((p) => /^rotate\(-?[\d.]+ -?[\d.]+ -?[\d.]+\)$/.test(p.transform ?? ""))).toBe(true);
        }
      }
      expect(drawFlat(spec, "front").insides.length).toBeGreaterThan(0);
    }
  });

  it("lays UVs out in metres (≈ 1 m per UV unit) so fabrics land at true scale", () => {
    for (const spec of GARMENT_TYPES.map(presetFor)) {
      for (const r of buildGarment(spec).regions.filter((x) => x.region === "body" || x.region === "sleeves")) {
        let area = 0, uvArea = 0;
        const P = r.positions, T = r.uvs;
        for (let k = 0; k < r.indices.length; k += 3) {
          const [a, b, c] = [r.indices[k], r.indices[k + 1], r.indices[k + 2]];
          const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
          const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
          area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
          uvArea += Math.abs((T[b * 2] - T[a * 2]) * (T[c * 2 + 1] - T[a * 2 + 1]) - (T[b * 2 + 1] - T[a * 2 + 1]) * (T[c * 2] - T[a * 2]));
        }
        const metresPerUV = Math.sqrt(area / uvArea);
        expect(metresPerUV, `${spec.type} ${r.region}`).toBeGreaterThan(0.8);
        expect(metresPerUV, `${spec.type} ${r.region}`).toBeLessThan(1.25);
      }
    }
  });

  it("winds every triangle consistently with its vertex normals, and the shell faces outwards", () => {
    for (const spec of [...GARMENT_TYPES.map(presetFor), ...sweep(7)]) {
      for (const r of buildGarment(spec).regions) {
        const P = r.positions, N = r.normals;
        let agree = 0, total = 0, outward = 0, facingOut = 0;
        // Sleeves are judged against their own (true) arm axis, the body against the vertical body axis.
        const block = new Block(spec);
        const axis: [number, number, number][] = [];
        if (r.region === "sleeves") {
          const sp = planSleeve(block, buildTorso(block));
          for (let d = 0; d <= sp.end + 0.02; d += 0.01) axis.push(sp.axis(d).c);
        }
        const nearestAxis = (x: number, y: number, z: number) => {
          const sx = x < 0 ? -1 : 1;
          let best: [number, number, number] = [0, y, 0], bd = Infinity;
          for (const q of axis) { const d = Math.hypot(x - q[0] * sx, y - q[1], z - q[2]); if (d < bd) { bd = d; best = [q[0] * sx, q[1], q[2]]; } }
          return best;
        };
        for (let k = 0; k < r.indices.length; k += 3) {
          const [a, b, c] = [r.indices[k], r.indices[k + 1], r.indices[k + 2]];
          const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
          const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
          const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
          const nx = N[a * 3] + N[b * 3] + N[c * 3], ny = N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1], nz = N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2];
          total++;
          if (fx * nx + fy * ny + fz * nz > 0) agree++;
          const cx = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, cy = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, cz = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
          if (r.region === "sleeves") {
            const q = nearestAxis(cx, cy, cz);
            const d = fx * (cx - q[0]) + fy * (cy - q[1]) + fz * (cz - q[2]);
            outward += d; if (d > 0) facingOut++;
          } else { outward += fx * cx + fz * cz; if (fx * cx + fz * cz > 0) facingOut++; }
        }
        // Cap sleeves (< 15 cm) are all blend zone pressed into the armpit: a few folded triangles are tolerated there.
        const capSleeve = r.region === "sleeves" && spec.sleeve.length < 15;
        expect(agree / total, `${spec.type} ${r.region} ${JSON.stringify(spec.sleeve)}`).toBeGreaterThan(capSleeve ? 0.85 : 0.97);
        if (r.region === "body" || r.region === "sleeves") {
          expect(outward, `${spec.type} ${r.region}`).toBeGreaterThan(0);
          // Catches an inverted surface (≈ 0–0.3). "body" also holds inner surfaces by design (hem facings, the inside
          // of rib bands, dropped-shoulder stubs); a short sleeve is mostly cap, far from its axis line.
          if (r.region === "body" || spec.sleeve.length >= 15) expect(facingOut / total, `${spec.type} ${r.region}`).toBeGreaterThan(0.6);
        }
      }
    }
  });

  it("cuts side vents for hem \"split\" (3D and flats differ from a straight hem)", () => {
    for (const type of ["tshirt", "shirt", "coat", "chapan"] as const) {
      const split = normalizeGarmentSpec({ ...presetFor(type), hem: "split" });
      const straight = normalizeGarmentSpec({ ...presetFor(type), hem: "straight" });
      expect(split.hem).toBe("split");
      expect(Buffer.from(buildGarmentGlb(split)).equals(Buffer.from(buildGarmentGlb(straight)))).toBe(false);
      const seams = (spec: GarmentSpec) => drawFlat(spec, "front").details.filter((d) => d.kind === "seam").length;
      expect(seams(split)).toBeGreaterThanOrEqual(seams(straight) + 2); // one slit per side seam
      expect(drawFlat(split, "back").details.filter((d) => d.kind === "seam").length).toBeGreaterThanOrEqual(2);
    }
  });

  it("measures in centimetres from the same numbers", () => {
    const m = measurementsFor(presetFor("tshirt"));
    expect(m.chest).toBe(108);
    expect(m.length).toBe(70);
    expect(m.sleeve).toBe(22);
    expect(m.shoulder).toBeGreaterThan(43);
    expect(measurementsFor(presetFor("vest"))).toMatchObject({ sleeve: 0, bicep: 0 });
  });

  it("carries overrides by region name and drops regions that are gone", () => {
    const parts = { "p0-body": { color: "#112233" }, "p1-pockets": { material: "denim" }, stray: { color: "#000000" } };
    const out = carryOverrides(parts, { body: "p0-body", pockets: "p1-pockets" }, { body: "p0-body", sleeves: "p1-sleeves" });
    expect(out).toEqual({ "p0-body": { color: "#112233" } });
  });

  it("lists every region in GARMENT_REGIONS order", () => {
    const spec = normalizeGarmentSpec({ ...presetFor("jacket"), panels: { yoke: true, side: true, sleeveStripe: true, edgeTrim: true } });
    const names = buildGarment(spec).regions.map((r) => r.region);
    expect(names).toEqual(GARMENT_REGIONS.filter((r) => names.includes(r)));
  });
});
