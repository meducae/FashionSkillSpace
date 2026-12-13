import { extname } from "node:path";
import type { GLTF } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";

export type AssetErrorCode = "not_gltf" | "too_large" | "external_resources" | "invalid_gltf"
  | "too_many_triangles" | "texture_too_large" | "unsupported_extension";

export class AssetValidationError extends Error {
  constructor(public readonly code: AssetErrorCode, message: string) {
    super(message);
    this.name = "AssetValidationError";
  }
}

export function triangleCount(mode: number = 4, count: number): number {
  if (mode === 4) return Math.floor(count / 3);
  if (mode === 5 || mode === 6) return Math.max(count - 2, 0);
  return 0;
}

const supported = new Set(ALL_EXTENSIONS.map((ext) => ext.EXTENSION_NAME).filter((name) =>
  name.startsWith("KHR_materials_") || ["EXT_texture_webp", "KHR_texture_transform",
    "KHR_mesh_quantization", "KHR_lights_punctual", "KHR_xmp_json_ld"].includes(name)));

// Bound expansion before validation or accessor allocation, including sparse data and shared meshes.
function checkGeometry(json: GLTF.IGLTF) {
  const accessors = json.accessors ?? [];
  const meshes = (json.meshes ?? []).map((mesh) => {
    let triangles = 0;
    let elements = 0;
    for (const primitive of mesh.primitives) {
      const count = accessors[primitive.indices ?? primitive.attributes.POSITION]?.count ?? 0;
      triangles += triangleCount(primitive.mode, count);
      elements += count;
    }
    return { triangles, elements };
  });
  const instances = (json.nodes ?? []).map((node) => meshes[node.mesh ?? -1]).filter(Boolean);
  for (const group of [meshes, instances]) {
    if (group.reduce((sum, mesh) => sum + mesh.triangles, 0) > 2_000_000) {
      throw new AssetValidationError("too_many_triangles", "Geometry exceeds two million triangles.");
    }
    if (group.reduce((sum, mesh) => sum + mesh.elements, 0) > 12_000_000) {
      throw new AssetValidationError("too_large", "Geometry exceeds the decoded element budget.");
    }
  }
  const components: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  const bytes: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const decoded = accessors.reduce((sum, a) => sum + a.count * (components[a.type] ?? 0) * (bytes[a.componentType] ?? 0), 0);
  if (decoded > 256 * 1024 ** 2 || (json.buffers ?? []).some((b) => b.byteLength > 256 * 1024 ** 2)) {
    throw new AssetValidationError("too_large", "Decoded geometry exceeds 256 MiB.");
  }
}

export function inspectInput(input: Uint8Array, filename: string, maxBytes: number) {
  if (!Number.isFinite(maxBytes) || maxBytes < 0 || input.byteLength > maxBytes) {
    throw new AssetValidationError("too_large", "Asset exceeds the upload byte limit.");
  }
  const ext = extname(filename).toLowerCase();
  if (ext !== ".glb" && ext !== ".gltf") {
    throw new AssetValidationError("unsupported_extension", "Expected a .glb or self-contained .gltf file.");
  }
  let content = input;
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  if (ext === ".glb") {
    if (input.length < 4 || view.getUint32(0, true) !== 0x46546c67) {
      throw new AssetValidationError("not_gltf", "Missing GLB signature.");
    }
    if (input.length < 20 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== input.length ||
        view.getUint32(16, true) !== 0x4e4f534a || view.getUint32(12, true) > input.length - 20) {
      throw new AssetValidationError("invalid_gltf", "Invalid GLB 2 header or JSON chunk.");
    }
    content = input.subarray(20, 20 + view.getUint32(12, true));
  }
  const source = new TextDecoder().decode(content).trimStart();
  if (!source.startsWith("{")) throw new AssetValidationError("not_gltf", "Missing glTF JSON signature.");
  const json: GLTF.IGLTF = JSON.parse(source);
  if (!json.asset?.version) throw new AssetValidationError("not_gltf", "Missing glTF asset version.");
  for (const resource of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (resource.uri !== undefined && !/^data:/i.test(resource.uri)) {
      throw new AssetValidationError("external_resources", "Buffers and images must be embedded.");
    }
  }
  if (ext === ".gltf" && json.buffers?.some((buffer) => buffer.uri === undefined)) {
    throw new AssetValidationError("invalid_gltf", "JSON glTF buffers need an embedded URI.");
  }
  for (const name of [...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])]) {
    if (!supported.has(name)) throw new AssetValidationError("unsupported_extension", "Unsupported glTF extension: " + name);
  }
  checkGeometry(json);
  return { json, binary: ext === ".glb" };
}
