/**
 * Asset import (user uploads through the codex-assets pipeline), image uploads (captured views), library import.
 * OWNER: atelier-platform.
 */
import { eq } from "drizzle-orm";
import { assetManifestSchema, type AssetKind, type AssetManifest, type LibraryAsset } from "@/contracts/asset";
import type { AssetDTO } from "@/contracts/domain";
import { newId } from "@/lib/ids";
import { AssetValidationError, processAsset } from "@/three/server/process-asset";
import { loadSubject, requireAnyCapability, requireProject } from "../authz";
import type { Actor, Ctx } from "../context";
import { writeTx, type Db } from "../db";
import { assets, blobs, designs, versions } from "../db/schema";
import { assetDTOs } from "../dto/versions";
import { LIMITS } from "../env";
import { AppError, type ErrorCode } from "../errors";
import { imageDimensions, sniffContentType } from "../storage/blobs";
import { addBlobRef, attachPreviews } from "./versions";

const PIPELINE_CODES: Record<string, ErrorCode> = {
  not_gltf: "asset_not_gltf",
  too_large: "asset_too_large",
  external_resources: "asset_external_resources",
  invalid_gltf: "asset_invalid_gltf",
  too_many_triangles: "asset_too_many_triangles",
  texture_too_large: "asset_texture_too_large",
  unsupported_extension: "asset_unsupported_extension",
};

/** Store bytes in the blob store and record their metadata (idempotent). */
export async function storeBlob(ctx: Ctx, bytes: Uint8Array, contentType: string): Promise<string> {
  const { hash, size } = await ctx.blobs.put(bytes);
  ctx.db
    .insert(blobs)
    .values({ hash, size, contentType, createdAt: ctx.now().toISOString() })
    .onConflictDoNothing()
    .run();
  return hash;
}

export async function uploadAsset(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  input: { bytes: Uint8Array; filename: string; kind: AssetKind; name: string; category?: string },
): Promise<AssetDTO> {
  const subject = loadSubject(ctx.db, actor);
  requireProject(ctx.db, subject, projectId, "asset.import");
  return (await storeProjectAsset(ctx, actor, projectId, input)).dto;
}

/**
 * The asset pipeline without the capability gate (callers authorise): validate + optimise with processAsset, store
 * the optimised and original blobs, record the asset in the project. Garments generated from a spec come through here
 * with their own gate (design.create / design.edit), because generating is design work, not an import.
 */
export async function storeProjectAsset(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  input: { bytes: Uint8Array; filename: string; kind: AssetKind; name: string; category?: string },
): Promise<{ dto: AssetDTO; manifest: AssetManifest }> {
  if (input.bytes.byteLength > LIMITS.assetUploadBytes)
    throw new AppError("asset_too_large", "asset exceeds the upload limit", { maxBytes: LIMITS.assetUploadBytes });
  let result: Awaited<ReturnType<typeof processAsset>>;
  try {
    result = await processAsset(input.bytes, { kind: input.kind, filename: input.filename, maxBytes: LIMITS.assetUploadBytes });
  } catch (err) {
    if (err instanceof AssetValidationError) {
      throw new AppError(PIPELINE_CODES[err.code] ?? "asset_invalid_gltf", err.message, { pipelineCode: err.code });
    }
    throw err;
  }
  const optimizedHash = await storeBlob(ctx, result.optimized, "model/gltf-binary");
  const originalHash = await storeBlob(ctx, result.original, sniffContentType(result.original) ?? "model/gltf-binary");
  const id = newId("ast");
  const at = ctx.now().toISOString();
  const row = {
    id,
    projectId,
    libraryId: null,
    kind: input.kind,
    name: input.name.trim() || input.filename,
    names: null,
    category: input.category?.trim() ?? "",
    blobHash: optimizedHash,
    originalBlobHash: originalHash,
    thumbnailUrl: null,
    manifest: result.manifest,
    license: null,
    uploadedById: actor.id,
    isSeed: !!ctx.seed,
    createdAt: at,
  };
  writeTx(ctx.db, (tx) => {
    tx.insert(assets).values(row).run();
    addBlobRef(tx, ctx, { hash: optimizedHash, scope: "project", projectId, refType: "asset", refId: id });
    addBlobRef(tx, ctx, { hash: originalHash, scope: "project", projectId, refType: "asset_original", refId: id });
    return null;
  });
  return { dto: assetDTOs(ctx.db, [row])[0], manifest: result.manifest };
}

/** Upload a captured view (PNG/WebP/JPEG) to a project; returns its hash for createVersion/attachPreviews. */
export async function uploadImage(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  bytes: Uint8Array,
): Promise<{ hash: string; width: number; height: number; contentType: string }> {
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, projectId, "project.view");
  requireAnyCapability(subject, facts, ["design.version", "scene.present", "design.edit", "note.create"]);
  if (bytes.byteLength > LIMITS.imageUploadBytes)
    throw new AppError("payload_too_large", "image exceeds the upload limit", { maxBytes: LIMITS.imageUploadBytes });
  const type = sniffContentType(bytes);
  if (type !== "image/png" && type !== "image/webp" && type !== "image/jpeg")
    throw new AppError("image_invalid", "expected a PNG, WebP or JPEG image");
  const dims = imageDimensions(bytes);
  if (!dims || dims.width < 16 || dims.height < 16 || dims.width > 8192 || dims.height > 8192)
    throw new AppError("image_invalid", "image dimensions are out of range");
  const hash = await storeBlob(ctx, bytes, type);
  addBlobRef(ctx.db, ctx, { hash, scope: "project", projectId, refType: "upload", refId: `${projectId}:${actor.id}` });
  return { hash, width: dims.width, height: dims.height, contentType: type };
}

/**
 * Import a curated library asset (public). The library file is already the pipeline's optimised output and its
 * manifest came from processAsset (scripts/3d-build-catalog.ts), so it is stored as-is (no second lossy encode).
 */
export async function importLibraryAsset(ctx: Ctx, lib: LibraryAsset, bytes: Uint8Array): Promise<string> {
  const manifest = assetManifestSchema.parse(lib.manifest);
  const hash = await storeBlob(ctx, bytes, "model/gltf-binary");
  upsertLibraryAsset(ctx.db, ctx, {
    id: lib.id,
    kind: lib.kind,
    name: lib.name.en,
    names: lib.name,
    category: lib.category,
    hash,
    thumbnailUrl: lib.thumbnail,
    manifest,
    license: lib.license,
  });
  return hash;
}

export function upsertLibraryAsset(
  db: Db,
  ctx: Ctx,
  a: {
    id: string;
    kind: AssetKind;
    name: string;
    names: { en: string; uz: string; ru: string } | null;
    category: string;
    hash: string;
    thumbnailUrl: string | null;
    manifest: LibraryAsset["manifest"];
    license: LibraryAsset["license"] | null;
  },
): void {
  const at = ctx.now().toISOString();
  const values = {
    id: a.id,
    projectId: null,
    libraryId: a.id,
    kind: a.kind,
    name: a.name,
    names: a.names,
    category: a.category,
    blobHash: a.hash,
    originalBlobHash: a.hash,
    thumbnailUrl: a.thumbnailUrl,
    manifest: a.manifest,
    license: a.license,
    uploadedById: null,
    isSeed: false,
    createdAt: at,
  };
  const existing = db.select({ id: assets.id }).from(assets).where(eq(assets.id, a.id)).get();
  if (existing) db.update(assets).set(values).where(eq(assets.id, a.id)).run();
  else db.insert(assets).values(values).run();
  addBlobRef(db, ctx, { hash: a.hash, scope: "public", refType: "asset", refId: a.id });
}

/**
 * For scripts (e.g. codex-engine's scripts/3d-render-previews.ts): store rendered views of a version and attach them
 * as its previews in one call. Images are sniffed (PNG/WebP/JPEG) and scoped to the version's project.
 *
 *   await attachPreviewImages(ctx, "v-city-3", [{ view: "front", bytes: png }]);
 */
export async function attachPreviewImages(
  ctx: Ctx,
  versionId: string,
  images: { view: "front" | "back" | "left" | "right" | "three_quarter" | "detail"; bytes: Uint8Array }[],
): Promise<void> {
  const version = ctx.db.select({ designId: versions.designId }).from(versions).where(eq(versions.id, versionId)).get();
  if (!version) throw new AppError("not_found", "version not found");
  const design = ctx.db.select({ projectId: designs.projectId }).from(designs).where(eq(designs.id, version.designId)).get()!;
  const previews = [];
  for (const image of images) {
    const type = sniffContentType(image.bytes);
    const dims = imageDimensions(image.bytes);
    if ((type !== "image/png" && type !== "image/webp" && type !== "image/jpeg") || !dims)
      throw new AppError("image_invalid", `preview ${image.view} is not a PNG, WebP or JPEG image`);
    const hash = await storeBlob(ctx, image.bytes, type);
    addBlobRef(ctx.db, ctx, { hash, scope: "project", projectId: design.projectId, refType: "upload", refId: `render:${versionId}` });
    previews.push({ view: image.view, hash, width: dims.width, height: dims.height });
  }
  attachPreviews(ctx, null, versionId, previews);
}
