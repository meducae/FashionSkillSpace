import { ColorUtils, type Document, type Material, type Primitive, type vec3 } from "@gltf-transform/core";
import type { MappingList, KHRMaterialsVariants } from "@gltf-transform/extensions";
import type { AssetManifest, AssetPart } from "@/contracts/asset";
import { makePartId } from "@/lib/design-state";
import { triangleCount } from "./asset-input";

type Bounds = AssetPart["bounds"];
const emptyBounds = (): Bounds => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
function include(bounds: Bounds, x: number, y: number, z: number) {
  bounds.min[0] = Math.min(bounds.min[0], x);
  bounds.min[1] = Math.min(bounds.min[1], y);
  bounds.min[2] = Math.min(bounds.min[2], z);
  bounds.max[0] = Math.max(bounds.max[0], x);
  bounds.max[1] = Math.max(bounds.max[1], y);
  bounds.max[2] = Math.max(bounds.max[2], z);
}
function finish(bounds: Bounds): Bounds {
  return bounds.min[0] === Infinity ? { min: [0, 0, 0], max: [0, 0, 0] } : bounds;
}
function textureSlots(material: Material): AssetPart["textures"] {
  const slots = new Set<AssetPart["textures"][number]>();
  for (const property of [material, ...material.listExtensions()]) {
    for (const edge of material.getGraph().listChildEdges(property)) {
      if (edge.getChild().propertyType !== "Texture") continue;
      const name = edge.getName().replace(/Texture$/, "");
      if (/sheen/i.test(name)) slots.add("sheen");
      else if (/transmission/i.test(name)) slots.add("transmission");
      else if (name === "baseColor" || name === "normal" || name === "occlusion" ||
          name === "metallicRoughness" || name === "emissive") slots.add(name);
      else slots.add("other");
    }
  }
  return [...slots];
}
function assignedMaterials(primitive: Primitive) {
  const mappings = primitive.getExtension<MappingList>("KHR_materials_variants")?.listMappings() ?? [];
  return new Set([primitive.getMaterial(), ...mappings.map((mapping) => mapping.getMaterial())]);
}

export function inspectScene(document: Document) {
  const root = document.getRoot();
  const materials = root.listMaterials();
  const parts = new Map(materials.map((material, materialIndex) => {
    const name = material.getName();
    const color = ColorUtils.factorToHex(material.getBaseColorFactor()).toString(16).padStart(6, "0");
    const part: AssetPart = { id: makePartId(materialIndex, name), name: name.trim() || `Material ${materialIndex + 1}`,
      materialIndex, meshNames: [], triangles: 0, hasUVs: false, textures: textureSlots(material),
      baseColor: material.getBaseColorTexture() ? null : "#" + color, bounds: emptyBounds() };
    return [material, part];
  }));
  let vertices = 0;
  let triangles = 0;
  let hasUVs = false;
  const bounds = emptyBounds();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  scene?.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    const matrix = node.getWorldMatrix();
    for (const primitive of mesh.listPrimitives()) {
      const positions = primitive.getAttribute("POSITION");
      if (!positions) continue;
      const indices = primitive.getIndices();
      const count = indices?.getCount() ?? positions.getCount();
      const faces = triangleCount(primitive.getMode(), count);
      const uv = !!primitive.getAttribute("TEXCOORD_0");
      triangles += faces;
      vertices += positions.getCount();
      hasUVs ||= uv;
      const local = emptyBounds();
      const point: vec3 = [0, 0, 0];
      for (let i = 0; i < count; i++) {
        const [x, y, z] = positions.getElement(indices ? indices.getScalar(i) : i, point);
        include(local, matrix[0]*x + matrix[4]*y + matrix[8]*z + matrix[12],
          matrix[1]*x + matrix[5]*y + matrix[9]*z + matrix[13],
          matrix[2]*x + matrix[6]*y + matrix[10]*z + matrix[14]);
      }
      if (!count) continue;
      include(bounds, ...local.min);
      include(bounds, ...local.max);
      for (const material of assignedMaterials(primitive)) {
        if (!material) continue;
        const part = parts.get(material)!;
        part.triangles += faces;
        part.hasUVs ||= uv;
        const meshName = mesh.getName() || node.getName();
        if (meshName && !part.meshNames.includes(meshName)) part.meshNames.push(meshName);
        include(part.bounds, ...local.min);
        include(part.bounds, ...local.max);
      }
    }
  });
  for (const part of parts.values()) part.bounds = finish(part.bounds);
  const box = finish(bounds);
  const variants = root.listExtensionsUsed().find((ext) => ext.extensionName === "KHR_materials_variants") as KHRMaterialsVariants | undefined;
  return {
    bounds: box, dimensionsCm: box.max.map((n, i) => (n - box.min[i]) * 100) as vec3,
    triangles, vertices, hasUVs, parts: [...parts.values()], meshes: root.listMeshes().length,
    textures: root.listTextures().length, materials: materials.length,
    maxTextureSize: root.listTextures().reduce((n, texture) => Math.max(n, ...(texture.getSize() ?? [0])), 0),
    variants: variants?.listVariants().map((variant) => variant.getName()) ?? [],
    extensionsUsed: root.listExtensionsUsed().map((ext) => ext.extensionName).sort(),
  } satisfies Partial<AssetManifest>;
}
