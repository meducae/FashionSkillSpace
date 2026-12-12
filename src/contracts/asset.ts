/**
 * Asset contracts: imported 3D assets (garments, accessories, dress forms), their inspection
 * manifest, licences, and the fabric material library.
 *
 * Producers: codex sessions (src/three/server/** builds manifests; public/library/catalog.json).
 * Consumers: platform (stores manifests), ai (part ids for pinned critique), ui (inspector, library).
 * OWNER: lead.
 */
import { z } from "zod";
import { hexColor, unit, vec3 } from "./design-state";

export const ASSET_MANIFEST_SCHEMA = "atelier/asset-manifest@1" as const;
export const ASSET_KINDS = ["garment", "accessory", "mannequin"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const LICENSE_IDS = [
  "CC0-1.0",
  "CC-BY-4.0",
  "MIT",
  "Apache-2.0",
  "OFL-1.1",
  "Unsplash",
  "Pexels",
  "Original", // created for ATELIER 3D in this repo
] as const;

export const assetLicenseSchema = z
  .object({
    license: z.enum(LICENSE_IDS),
    title: z.string().min(1),
    author: z.string().min(1),
    sourceUrl: z.string().url(),
    /** Exact attribution line required by the licence (null for CC0/Original). */
    attribution: z.string().nullable(),
    /** What we changed (optimised, retextured, decimated…), null if unchanged. */
    modifications: z.string().nullable(),
  })
  .strict();
export type AssetLicense = z.infer<typeof assetLicenseSchema>;

export const TEXTURE_SLOTS = [
  "baseColor",
  "normal",
  "metallicRoughness",
  "occlusion",
  "emissive",
  "sheen",
  "transmission",
  "other",
] as const;

export const assetPartSchema = z
  .object({
    /** makePartId(materialIndex, materialName) — see src/lib/design-state.ts */
    id: z.string().min(1),
    /** Human-readable name (material name, cleaned). */
    name: z.string(),
    materialIndex: z.number().int().nonnegative(),
    meshNames: z.array(z.string()),
    triangles: z.number().int().nonnegative(),
    hasUVs: z.boolean(),
    /** Authored base colour factor as hex, null when fully textured/unknown. */
    baseColor: hexColor.nullable(),
    textures: z.array(z.enum(TEXTURE_SLOTS)),
    bounds: z.object({ min: vec3, max: vec3 }).strict(),
  })
  .strict();
export type AssetPart = z.infer<typeof assetPartSchema>;

export const validationMessageSchema = z
  .object({
    code: z.string(),
    severity: z.enum(["error", "warning", "info"]),
    message: z.string(),
    pointer: z.string().nullable(),
  })
  .strict();

export const assetManifestSchema = z
  .object({
    schema: z.literal(ASSET_MANIFEST_SCHEMA),
    kind: z.enum(ASSET_KINDS),
    bytes: z.number().int().nonnegative(), // optimised GLB
    originalBytes: z.number().int().nonnegative(),
    generator: z.string().nullable(),
    bounds: z.object({ min: vec3, max: vec3 }).strict(), // metres, asset space
    dimensionsCm: vec3, // width, height, depth
    triangles: z.number().int().nonnegative(),
    vertices: z.number().int().nonnegative(),
    meshes: z.number().int().nonnegative(),
    materials: z.number().int().nonnegative(),
    textures: z.number().int().nonnegative(),
    maxTextureSize: z.number().int().nonnegative(),
    hasUVs: z.boolean(),
    parts: z.array(assetPartSchema),
    /** KHR_materials_variants names, if any. */
    variants: z.array(z.string()),
    extensionsUsed: z.array(z.string()),
    validation: z
      .object({
        errors: z.number().int(),
        warnings: z.number().int(),
        infos: z.number().int(),
        messages: z.array(validationMessageSchema).max(50),
      })
      .strict(),
    /** Optimisation steps applied (e.g. "dedup", "prune", "textures→webp 2048"). */
    optimizations: z.array(z.string()),
  })
  .strict();
export type AssetManifest = z.infer<typeof assetManifestSchema>;

/* ------------------------------------------------------------------ */
/* Fabric material library                                            */
/* ------------------------------------------------------------------ */

export const FABRIC_CATEGORIES = [
  "wool",
  "silk",
  "cotton",
  "linen",
  "denim",
  "leather",
  "velvet",
  "knit",
  "synthetic",
  "technical",
  "metal",
  "other",
] as const;
export type FabricCategory = (typeof FABRIC_CATEGORIES)[number];

export const localizedTextSchema = z.object({ en: z.string(), uz: z.string(), ru: z.string() }).strict();
export type LocalizedText = z.infer<typeof localizedTextSchema>;

export const fabricMaterialSchema = z
  .object({
    /** Immutable id; a changed fabric must get a new id (e.g. "wool-gabardine-2"). */
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: localizedTextSchema,
    category: z.enum(FABRIC_CATEGORIES),
    /** Visual description of the fabric; the 3D material is a visual approximation, not a lab spec. */
    description: localizedTextSchema,
    maps: z
      .object({
        baseColor: z.string().nullable(), // URL under /library/materials/<id>/
        normal: z.string().nullable(),
        roughness: z.string().nullable(),
        ao: z.string().nullable(),
      })
      .strict(),
    /** Physical size of one texture tile in centimetres (drives pattern scale). */
    tileSizeCm: z.number().positive(),
    defaults: z
      .object({
        color: hexColor,
        roughness: unit,
        metalness: unit,
        sheen: unit,
        sheenColor: hexColor,
        sheenRoughness: unit,
      })
      .strict(),
    /** Whether `color` tints the base map (true for most dyed fabrics). */
    tintable: z.boolean(),
    thumbnail: z.string(), // URL of a rendered swatch
    license: assetLicenseSchema,
  })
  .strict();
export type FabricMaterial = z.infer<typeof fabricMaterialSchema>;

export const libraryAssetSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    kind: z.enum(ASSET_KINDS),
    name: localizedTextSchema,
    /** e.g. "dress", "jacket", "coat", "shirt", "trousers", "skirt", "bag", "shoe", "eyewear", "dress-form" */
    category: z.string(),
    file: z.string(), // URL under /library/
    thumbnail: z.string(),
    manifest: assetManifestSchema,
    license: assetLicenseSchema,
  })
  .strict();
export type LibraryAsset = z.infer<typeof libraryAssetSchema>;

export const environmentSchema = z
  .object({
    id: z.string(),
    file: z.string(), // .hdr / .exr URL under /library/environments/
    license: assetLicenseSchema,
  })
  .strict();

/** public/library/catalog.json — produced by the codex asset session. */
export const libraryCatalogSchema = z
  .object({
    schema: z.literal("atelier/library-catalog@1"),
    garments: z.array(libraryAssetSchema),
    accessories: z.array(libraryAssetSchema),
    mannequins: z.array(libraryAssetSchema),
    materials: z.array(fabricMaterialSchema),
    environments: z.array(environmentSchema),
  })
  .strict();
export type LibraryCatalog = z.infer<typeof libraryCatalogSchema>;
