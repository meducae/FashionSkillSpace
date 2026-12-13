import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { assetManifestSchema } from "@/contracts/asset";
import { AssetValidationError, processAsset } from "./process-asset";
import type { AssetErrorCode } from "./asset-input";

const source = readFileSync(new URL("./fixtures/panel.gltf", import.meta.url));
const panel = () => JSON.parse(source.toString());
const bytes = (value: unknown) => Buffer.from(JSON.stringify(value));
const opts = { filename: "sample.gltf", kind: "garment" } as const;
async function rejects(input: Uint8Array, code: AssetErrorCode, filename = "sample.gltf", maxBytes?: number) {
  const err = await processAsset(input, { ...opts, filename, maxBytes }).catch((error: unknown) => error);
  expect(err).toBeInstanceOf(AssetValidationError);
  expect(err).toMatchObject({ code });
}

describe("processAsset", () => {
  it("preserves duplicate and unused slots, untextured UVs and placed bounds across GLB export", async () => {
    const { manifest, optimized, original } = await processAsset(source, opts);
    expect(original).toEqual(source);
    expect(assetManifestSchema.parse(manifest)).toEqual(manifest);
    expect(manifest.parts.map((p) => p.id)).toEqual(["p0-unused", "p1-shell", "p2-shell"]);
    expect(manifest.parts.map((p) => p.triangles)).toEqual([0, 2, 0]);
    expect(manifest.dimensionsCm).toEqual([50, 100, 100]);
    expect(manifest.parts[1]).toMatchObject({ hasUVs: true, meshNames: ["Front panel"], bounds: { min: [1,0,0], max: [1.5,1,1] } });
    expect((await new NodeIO().readBinary(optimized)).getRoot().listMaterials().map((m) => m.getName())).toEqual(["Unused","Shell","Shell"]);
    expect((await processAsset(optimized, { ...opts, filename: "again.GLB" })).manifest.triangles).toBe(2);
  });
  it("appends a default material for unassigned primitives", async () => {
    const j = panel(); delete j.meshes[0].primitives[0].material;
    const { manifest } = await processAsset(bytes(j), opts);
    expect(manifest.parts.at(-1)).toMatchObject({ materialIndex: 3, triangles: 2, hasUVs: true });
  });
  it("rejects incorrect signatures and unsupported file/feature extensions", async () => {
    await rejects(source, "not_gltf", "bad.glb");
    await rejects(bytes({ a: 1 }), "not_gltf");
    await rejects(source, "unsupported_extension", "shirt.obj");
    const j = panel(); j.extensionsUsed = ["UNKNOWN_vendor"];
    await rejects(bytes(j), "unsupported_extension");
  });
  it("rejects incomplete or invalid glTF and mismatched byte limits", async () => {
    const j = panel(); j.meshes[0].primitives[0].material = 8;
    await rejects(bytes(j), "invalid_gltf");
    await rejects(source, "too_large", "tiny.gltf", source.length - 1);
    await rejects(Buffer.from("glTF"), "invalid_gltf", "bad.glb");
  });
  it("rejects external buffer and image resources", async () => {
    const j = panel(); j.images = [{ uri: "cloth.png" }];
    await rejects(bytes(j), "external_resources");
    delete j.images; j.buffers[0].uri = "geometry.bin";
    await rejects(bytes(j), "external_resources");
  });
  it("enforces the render triangle budget for strips, fans and instances", async () => {
    for (const mode of [4,5,6]) {
      const j = panel(); j.meshes[0].primitives[0].mode = mode;
      j.accessors[0].count = mode === 4 ? 3_000_003 : 1_000_003;
      await rejects(bytes(j), "too_many_triangles");
    }
  });
  it("checks source texture dimensions and embeds a WebP bounded to 2048", async () => {
    const j = panel(); j.textures = [{ source: 0 }];
    j.materials[1].pbrMetallicRoughness = { baseColorTexture: { index: 0 } };
    for (const width of [4097, 2050]) {
      const png = await sharp({ create: { width, height: 10, channels: 4, background: "#446688" } }).png().toBuffer();
      j.images = [{ uri: "data:image/png;base64," + png.toString("base64") }];
      if (width > 4096) await rejects(bytes(j), "texture_too_large");
      else {
        const { manifest } = await processAsset(bytes(j), opts);
        expect(manifest).toMatchObject({ maxTextureSize: 2048, textures: 1, extensionsUsed: ["EXT_texture_webp"] });
        expect(manifest.parts[1].textures).toEqual(["baseColor"]);
      }
    }
  });
});
