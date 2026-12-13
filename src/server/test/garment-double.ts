/**
 * Test double for src/garment's buildGarmentGlb (until garment M1, and for failure cases after). It honours the same
 * contract: a GLB with one primitive and one material per region, named by region, in regionsFor(spec) order, with
 * distinct factors so the pipeline's dedup keeps them apart. Geometry depends on the spec's numbers, so different
 * specs give different bytes and the same spec gives byte-identical bytes.
 */
import { Document, NodeIO } from "@gltf-transform/core";
import { regionsFor, type GarmentSpec } from "@/contracts/garment";
import { addPrimitive, lathe } from "../seed/dev-fixture";

export async function fakeGarmentGlb(spec: GarmentSpec, opts: { drop?: string; rename?: [string, string] } = {}): Promise<Uint8Array> {
  const doc = new Document();
  doc.createBuffer();
  const mesh = doc.createMesh("garment");
  const radius = 0.15 + spec.body.ease / 400;
  const height = spec.body.length / 100;
  regionsFor(spec).forEach((region, i) => {
    if (region === opts.drop) return;
    const name = opts.rename && opts.rename[0] === region ? opts.rename[1] : region;
    const material = doc
      .createMaterial(name)
      .setBaseColorFactor([0.9 - i * 0.02, 0.87, 0.81, 1])
      .setRoughnessFactor(0.8 - i * 0.02)
      .setMetallicFactor(region === "hardware" ? 1 : 0);
    const y0 = 1.45 - height + (i * height) / 16;
    addPrimitive(doc, mesh, lathe([[radius, y0], [radius + 0.01, y0 + height / 20]], 12), material);
  });
  doc.createScene("garment").addChild(doc.createNode("garment").setMesh(mesh));
  return new NodeIO().writeBinary(doc);
}
