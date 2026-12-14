// Garment engine benchmark: build time and triangle counts per preset (+ the flagship jacket).
// Usage: npx tsx scripts/garment-bench.mjs
import { GARMENT_TYPES, presetFor, normalizeGarmentSpec } from "../src/contracts/garment.ts";
import { buildGarment, buildGarmentGlb, drawFlat } from "../src/garment/index.ts";

const flagship = normalizeGarmentSpec({
  ...presetFor("jacket"),
  body: { length: 66, ease: 32, flare: 0, shoulderDrop: 8 },
  neckline: "stand", closure: "zip", sleeve: { length: 62, width: 14, cuff: "band" },
  panels: { yoke: true, side: true, sleeveStripe: true, edgeTrim: false },
});
const specs = [...GARMENT_TYPES.map((t) => [t, presetFor(t)]), ["flagship", flagship]];
const rows = [];
for (const [name, spec] of specs) {
  // Each run uses a fresh spec object with a unique length nudge so the memo cache never hits.
  const times = [];
  for (let k = 0; k < 7; k++) {
    const s = structuredClone(spec);
    s.body.length = spec.body.length + k * 1e-9 + Math.random() * 1e-9;
    const t0 = performance.now();
    buildGarmentGlb(s);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const mesh = buildGarment(spec);
  const tris = mesh.regions.reduce((s, r) => s + r.indices.length / 3, 0);
  const bytes = buildGarmentGlb(spec).byteLength;
  const t0 = performance.now(); drawFlat(structuredClone({ ...spec, body: { ...spec.body, length: spec.body.length + 1e-7 } }), "front"); const tf = performance.now() - t0;
  rows.push({ name, medianMs: +times[3].toFixed(1), minMs: +times[0].toFixed(1), triangles: tris, kb: Math.round(bytes / 1024), flatMs: +tf.toFixed(1),
    bounds: mesh.bounds.min.map((v, i) => `${v.toFixed(2)}..${mesh.bounds.max[i].toFixed(2)}`).join(" "), regions: mesh.regions.map((r) => r.region).join(",") });
}
console.table(rows);
