import { NodeIO, Logger, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, listTextureSlots, prune, unpartition, weld } from "@gltf-transform/functions";
import { validateBytes } from "gltf-validator";
import sharp from "sharp";
import { ASSET_MANIFEST_SCHEMA, assetManifestSchema, type AssetKind, type AssetManifest } from "@/contracts/asset";
import { AssetValidationError, inspectInput } from "./asset-input";
import { inspectScene } from "./asset-inspection";

export { AssetValidationError } from "./asset-input";

// Next can enforce its client-module boundary. Standalone Node scripts use the same entry point.
if (process.env.NEXT_RUNTIME) void import("server-only");

async function validate(input: Uint8Array, format: "glb" | "gltf"): Promise<AssetManifest["validation"]> {
  const options = { format, writeTimestamp: false, maxIssues: 256 };
  const first = (await validateBytes(input, options)).issues;
  let issues = first;
  const ignored = new Set<string>();
  // Validator stops scanning at maxIssues. Continue beyond repeated non-error diagnostics.
  while (true) {
    if (issues.numErrors) {
      const error = issues.messages.find((message) => message.severity === 0);
      throw new AssetValidationError("invalid_gltf", error ? error.code + " " + error.message : "Invalid glTF.");
    }
    if (!issues.truncated) break;
    for (const message of issues.messages) ignored.add(message.code);
    issues = (await validateBytes(input, { ...options, ignoredIssues: [...ignored] })).issues;
  }
  return { errors: 0, warnings: first.numWarnings, infos: first.numInfos + first.numHints,
    messages: first.messages.slice(0, 50).map(({ code, message, pointer, severity }) => ({
      code, message, pointer: pointer ?? null, severity: severity === 1 ? "warning" : "info",
    })) };
}

export async function processAsset(input: Uint8Array, opts: { kind: AssetKind; filename: string; maxBytes?: number }):
Promise<{ manifest: AssetManifest; optimized: Uint8Array; original: Uint8Array }> {
  try {
    const { json, binary } = inspectInput(input, opts.filename, opts.maxBytes ?? 60 * 1024 ** 2);
    const validation = await validate(input, binary ? "glb" : "gltf");
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setLogger(new Logger(Logger.Verbosity.SILENT));
    const document = binary ? await io.readBinary(input) : await io.readJSON({ json, resources: {} });
    const root = document.getRoot();
    for (const texture of root.listTextures()) {
      const image = texture.getImage();
      if (!image) throw new AssetValidationError("invalid_gltf", "Missing embedded image.");
      const { width, height, format, pages } = await sharp(image, { limitInputPixels: false }).metadata();
      if (width > 4096 || height > 4096) throw new AssetValidationError("texture_too_large", "Texture exceeds 4096 pixels.");
      if (!["png", "jpeg", "webp"].includes(format) || (pages ?? 1) > 1) {
        throw new AssetValidationError("unsupported_extension", "Expected a still PNG, JPEG or WebP texture.");
      }
    }
    // Keep authored slots, names, untextured UVs, unused variant materials, seams and morph targets.
    const resources = [PropertyType.ACCESSOR, PropertyType.TEXTURE];
    await document.transform(weld({ overwrite: false }), dedup({ propertyTypes: resources }),
      prune({ propertyTypes: [...resources, PropertyType.BUFFER], keepAttributes: true, keepIndices: true,
        keepSolidTextures: true, keepExtras: true }), unpartition());
    const optimizations = ["weld (unindexed)", "dedup (accessors and images)", "prune (unused resources)"];
    // A material-less primitive still needs an editable slot. Append after every authored material.
    const implicit = root.listMeshes().flatMap((mesh) => mesh.listPrimitives()).filter((p) => !p.getMaterial());
    if (implicit.length) {
      const fallback = document.createMaterial("Default material");
      for (const primitive of implicit) primitive.setMaterial(fallback);
      optimizations.push("explicit default material");
    }
    for (const texture of root.listTextures()) {
      const dataMap = listTextureSlots(texture).some((slot) => !/baseColor|emissive|sheenColor|diffuseTexture/i.test(slot));
      const encoded = await sharp(texture.getImage()!).resize({ width: 2048, height: 2048, fit: "inside",
        withoutEnlargement: true }).webp({ quality: 88, lossless: dataMap, effort: 4 }).toBuffer();
      texture.setImage(encoded).setMimeType("image/webp").setURI("");
    }
    if (root.listTextures().length) {
      document.createExtension(EXTTextureWebP).setRequired(true);
      optimizations.push("WebP ≤2048 px (lossless data maps)");
    }
    const optimized = await io.writeBinary(document);
    await validate(optimized, "glb");
    const manifest = assetManifestSchema.parse({
      schema: ASSET_MANIFEST_SCHEMA, kind: opts.kind, generator: json.asset.generator ?? null,
      bytes: optimized.byteLength, originalBytes: input.byteLength, ...inspectScene(document), optimizations, validation,
    });
    return { manifest, optimized, original: input };
  } catch (error) {
    if (error instanceof AssetValidationError) throw error;
    throw new AssetValidationError("invalid_gltf", error instanceof Error ? error.message : String(error));
  }
}
