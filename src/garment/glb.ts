/**
 * Minimal, deterministic glTF 2.0 binary writer for generated garments: one mesh, one primitive per region, one
 * material per region (named by region, GARMENT_REGIONS order), doubleSided, no extensions, no textures.
 * Default look = a designer's toile: natural calico, each region with slightly different factors (so the asset
 * pipeline never merges two regions), linings a touch darker, hardware dark metal.
 */
import type { GarmentRegion } from "@/contracts/garment";
import type { GarmentMesh } from "./types";

export const GENERATOR = "ATELIER parametric garment v1";

const TOILE: Record<GarmentRegion, { hex: string; roughness: number; metallic: number }> = {
  body: { hex: "#e6dfcf", roughness: 0.92, metallic: 0 },
  yoke: { hex: "#e3dccb", roughness: 0.915, metallic: 0 },
  "side-panels": { hex: "#e1dac8", roughness: 0.925, metallic: 0 },
  sleeves: { hex: "#e5decd", roughness: 0.918, metallic: 0 },
  "sleeve-stripes": { hex: "#dcd5c3", roughness: 0.91, metallic: 0 },
  cuffs: { hex: "#e2dbca", roughness: 0.93, metallic: 0 },
  collar: { hex: "#e4ddcc", roughness: 0.912, metallic: 0 },
  hood: { hex: "#e4dccb", roughness: 0.922, metallic: 0 },
  lapels: { hex: "#e2dbc9", roughness: 0.908, metallic: 0 },
  placket: { hex: "#e3dbcb", roughness: 0.917, metallic: 0 },
  pockets: { hex: "#e5ddcc", roughness: 0.927, metallic: 0 },
  "hem-band": { hex: "#ddd6c4", roughness: 0.94, metallic: 0 },
  trim: { hex: "#d7cfbb", roughness: 0.9, metallic: 0 },
  lining: { hex: "#d4ccb8", roughness: 0.86, metallic: 0 },
  hardware: { hex: "#2f3033", roughness: 0.38, metallic: 1 },
};

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function factor(hex: string): [number, number, number, number] {
  const v = [1, 3, 5].map((i) => srgbToLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  return [round(v[0]), round(v[1]), round(v[2]), 1];
}
const round = (x: number) => Math.round(x * 1e6) / 1e6;

export function toileMaterial(region: GarmentRegion) {
  const m = TOILE[region];
  return {
    name: region,
    pbrMetallicRoughness: { baseColorFactor: factor(m.hex), metallicFactor: m.metallic, roughnessFactor: m.roughness },
    doubleSided: true,
  };
}

export function garmentToGlb(mesh: GarmentMesh): Uint8Array {
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const push = (bytes: Uint8Array, target: number) => {
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(new Uint8Array(pad)); offset += pad; }
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.byteLength, target });
    chunks.push(bytes);
    offset += bytes.byteLength;
    return bufferViews.length - 1;
  };
  const asBytes = (a: Float32Array | Uint16Array | Uint32Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const primitives: object[] = [];
  const materials: object[] = [];
  mesh.regions.forEach((r, index) => {
    const count = r.positions.length / 3;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
      const v = r.positions[i * 3 + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
    const pos = push(asBytes(r.positions), 34962);
    accessors.push({ bufferView: pos, componentType: 5126, count, type: "VEC3", min, max });
    const nrm = push(asBytes(r.normals), 34962);
    accessors.push({ bufferView: nrm, componentType: 5126, count, type: "VEC3" });
    const uv = push(asBytes(r.uvs), 34962);
    accessors.push({ bufferView: uv, componentType: 5126, count, type: "VEC2" });
    const small = count < 65535;
    const idx = small ? Uint16Array.from(r.indices) : r.indices;
    const ib = push(asBytes(idx), 34963);
    accessors.push({ bufferView: ib, componentType: small ? 5123 : 5125, count: r.indices.length, type: "SCALAR" });
    const a = accessors.length - 4;
    primitives.push({ attributes: { POSITION: a, NORMAL: a + 1, TEXCOORD_0: a + 2 }, indices: a + 3, material: index, mode: 4 });
    materials.push(toileMaterial(r.region));
  });
  const binPad = (4 - (offset % 4)) % 4;
  if (binPad) { chunks.push(new Uint8Array(binPad)); offset += binPad; }
  const json = {
    asset: { version: "2.0", generator: GENERATOR },
    scene: 0,
    scenes: [{ name: "garment", nodes: [0] }],
    nodes: [{ name: "garment", mesh: 0 }],
    meshes: [{ name: "garment", primitives }],
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };
  let text = JSON.stringify(json);
  while (text.length % 4) text += " ";
  const jsonBytes = new TextEncoder().encode(text);
  const total = 12 + 8 + jsonBytes.byteLength + 8 + offset;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonBytes.byteLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  let o = 20 + jsonBytes.byteLength;
  view.setUint32(o, offset, true);
  view.setUint32(o + 4, 0x004e4942, true);
  o += 8;
  for (const c of chunks) { out.set(c, o); o += c.byteLength; }
  return out;
}
