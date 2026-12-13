/**
 * Development fixture garment — used by the seed ONLY while public/library/catalog.json does not exist yet
 * (the curated library is produced by codex-assets). A simple sleeveless dress built as surfaces of revolution
 * with three material slots (shell, lining, waistband) so parts, fabrics and notes can be exercised end to end.
 * It goes through the real pipeline (processAsset) for its manifest. OWNER: atelier-platform.
 */
import { Document, NodeIO } from "@gltf-transform/core";

export const DEV_FIXTURE_ID = "dev-fixture-dress";
/** The same fixture GLB registered as an accessory (rehearsal profile maps every accessory slot to it). */
export const DEV_FIXTURE_ACCESSORY_ID = "dev-fixture-accessory";

type Profile = [radius: number, height: number][];

/** Lathe a 2D profile around the Y axis; returns positions, normals, uvs and indices. */
export function lathe(profile: Profile, segments: number, inward = false) {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rows = profile.length;
  // Cumulative profile length for v coordinates.
  const lengths = [0];
  for (let i = 1; i < rows; i++) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    lengths.push(lengths[i - 1] + Math.hypot(r1 - r0, y1 - y0));
  }
  const total = lengths[rows - 1] || 1;
  for (let s = 0; s <= segments; s++) {
    const a = (s / segments) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (let i = 0; i < rows; i++) {
      const [r, y] = profile[i];
      positions.push(r * sin, y, r * cos);
      // Profile tangent → outward normal in the meridian plane.
      const [rp, yp] = profile[Math.max(0, i - 1)];
      const [rn, yn] = profile[Math.min(rows - 1, i + 1)];
      let nr = yn - yp;
      let ny = -(rn - rp);
      const len = Math.hypot(nr, ny) || 1;
      nr /= len;
      ny /= len;
      const sign = inward ? -1 : 1;
      normals.push(sign * nr * sin, sign * ny, sign * nr * cos);
      uvs.push(s / segments, lengths[i] / total);
    }
  }
  for (let s = 0; s < segments; s++) {
    for (let i = 0; i < rows - 1; i++) {
      const a = s * rows + i;
      const b = (s + 1) * rows + i;
      if (inward) indices.push(a, a + 1, b, b, a + 1, b + 1);
      else indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { positions, normals, uvs, indices };
}

export function addPrimitive(
  doc: Document,
  mesh: ReturnType<Document["createMesh"]>,
  geometry: ReturnType<typeof lathe>,
  material: ReturnType<Document["createMaterial"]>,
) {
  const buffer = doc.getRoot().listBuffers()[0];
  const position = doc.createAccessor().setType("VEC3").setArray(new Float32Array(geometry.positions)).setBuffer(buffer);
  const normal = doc.createAccessor().setType("VEC3").setArray(new Float32Array(geometry.normals)).setBuffer(buffer);
  const uv = doc.createAccessor().setType("VEC2").setArray(new Float32Array(geometry.uvs)).setBuffer(buffer);
  const index = doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(geometry.indices)).setBuffer(buffer);
  mesh.addPrimitive(
    doc
      .createPrimitive()
      .setAttribute("POSITION", position)
      .setAttribute("NORMAL", normal)
      .setAttribute("TEXCOORD_0", uv)
      .setIndices(index)
      .setMaterial(material),
  );
}

/**
 * A GLB (bytes) of the fixture dress, in metres, standing on y = 0. Options produce "revised" garment files for tests
 * of the garment-update flow (a renamed band → a different part id; an extra hem trim → a new part).
 */
export async function buildDevFixtureGlb(opts: { bandName?: string; hemTrim?: boolean } = {}): Promise<Uint8Array> {
  const doc = new Document();
  doc.createBuffer();
  doc.getRoot().getAsset().generator = "ATELIER 3D dev fixture";
  const shell = doc.createMaterial("Shell").setBaseColorFactor([0.62, 0.55, 0.48, 1]).setRoughnessFactor(0.78).setMetallicFactor(0);
  const lining = doc.createMaterial("Lining").setBaseColorFactor([0.86, 0.83, 0.78, 1]).setRoughnessFactor(0.55).setMetallicFactor(0);
  const band = doc
    .createMaterial(opts.bandName ?? "Waistband")
    .setBaseColorFactor([0.2, 0.19, 0.18, 1])
    .setRoughnessFactor(0.6)
    .setMetallicFactor(0);
  shell.setDoubleSided(false);
  lining.setDoubleSided(false);

  // Sleeveless A-line dress: hem → skirt → waist → bodice → neckline.
  const body: Profile = [
    [0.34, 0.5],
    [0.3, 0.62],
    [0.24, 0.78],
    [0.18, 0.92],
    [0.145, 1.02],
    [0.142, 1.07],
    [0.16, 1.17],
    [0.175, 1.26],
    [0.165, 1.33],
    [0.14, 1.38],
  ];
  const inner: Profile = body.map(([r, y]) => [r - 0.006, y]);
  const waistband: Profile = [
    [0.149, 1.015],
    [0.152, 1.025],
    [0.152, 1.065],
    [0.149, 1.075],
  ];
  const mesh = doc.createMesh("Dress");
  addPrimitive(doc, mesh, lathe(body, 64), shell);
  addPrimitive(doc, mesh, lathe(inner, 64, true), lining);
  addPrimitive(doc, mesh, lathe(waistband, 64), band);
  if (opts.hemTrim) {
    const trim = doc.createMaterial("Hem trim").setBaseColorFactor([0.1, 0.1, 0.1, 1]).setRoughnessFactor(0.5).setMetallicFactor(0);
    addPrimitive(doc, mesh, lathe([[0.342, 0.5], [0.345, 0.52], [0.338, 0.54]], 64), trim);
  }
  const node = doc.createNode("Dress").setMesh(mesh);
  doc.createScene("Scene").addChild(node);
  return new NodeIO().writeBinary(doc);
}
