/**
 * Reference images for AI runs (garment proposal: a designer's sketch or photo), before any project exists.
 * Person-scoped and never public: the bytes are validated, re-encoded (EXIF orientation applied, ALL metadata dropped,
 * so no camera or GPS data is kept) and capped at 1024 px, then stored through the platform's blob store with a
 * blob ref of scope "user" for the uploader. A run accepts only a reference its requester owns. OWNER: atelier-ai.
 */
import { and, eq } from "drizzle-orm";
import sharp, { type Metadata } from "sharp";
import type { Viewer } from "@/contracts/domain";
import type { Ctx } from "@/server/context";
import { blobRefs } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import { storeBlob } from "@/server/services/assets";
import { addBlobRef } from "@/server/services/versions";

export const REFERENCE_MAX_SIDE = 1024;
const FORMATS = new Set(["png", "jpeg", "webp"]);

export async function storeReferenceImage(ctx: Ctx, viewer: Viewer, bytes: Uint8Array): Promise<{ hash: string; width: number; height: number }> {
  let meta: Metadata;
  try {
    meta = await sharp(bytes, { limitInputPixels: 8192 * 8192 }).metadata();
  } catch {
    throw new AppError("image_invalid", "expected a PNG, JPEG or WebP image");
  }
  if (!meta.format || !FORMATS.has(meta.format)) throw new AppError("image_invalid", "expected a PNG, JPEG or WebP image");
  if (!meta.width || !meta.height || meta.width < 16 || meta.height < 16 || meta.width > 8192 || meta.height > 8192) {
    throw new AppError("image_invalid", "image dimensions are out of range");
  }
  // sharp writes no metadata unless asked to: the stored copy has no EXIF, GPS, XMP or comments.
  const { data, info } = await sharp(bytes, { limitInputPixels: 8192 * 8192 })
    .rotate()
    .resize({ width: REFERENCE_MAX_SIDE, height: REFERENCE_MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });
  const out = new Uint8Array(data);
  const hash = await storeBlob(ctx, out, "image/png");
  addBlobRef(ctx.db, ctx, { hash, scope: "user", userId: viewer.id, refType: "ai_reference", refId: viewer.id });
  return { hash, width: info.width, height: info.height };
}

/** The reference was uploaded by this person (and only then may a run of theirs use it). */
export function ownsReference(ctx: Ctx, userId: string, hash: string): boolean {
  return !!ctx.db
    .select({ hash: blobRefs.hash })
    .from(blobRefs)
    .where(and(eq(blobRefs.hash, hash), eq(blobRefs.scope, "user"), eq(blobRefs.userId, userId), eq(blobRefs.refType, "ai_reference")))
    .get();
}
