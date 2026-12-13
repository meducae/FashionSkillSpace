import { describe, expect, it } from "vitest";
import { validateBytes } from "gltf-validator";
import {
  CHEST_POCKETS, CLOSURES, CUFFS, GARMENT_REGIONS, GARMENT_RULES, GARMENT_TYPES, HEMS, HIP_POCKETS, NECKLINES,
  garmentIssues, normalizeGarmentSpec, presetFor, regionsFor, type GarmentSpec,
} from "@/contracts/garment";
import { makePartId } from "@/lib/design-state";
import { processAsset } from "@/three/server/process-asset";
import { buildGarment, buildGarmentGlb, carryOverrides, drawFlat, measurementsFor } from "./index";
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
