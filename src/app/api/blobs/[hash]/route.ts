/**
 * GET/HEAD /api/blobs/:sha256 — content-addressed files (architecture §5).
 * 400 invalid_id for a malformed hash (before any storage access); 404 when missing OR not readable by the viewer
 * (same response, no existence oracle). Bytes are verified against the hash before they are served.
 * Cache-Control: private, max-age=1y, immutable · ETag "<hash>" (304 on If-None-Match) · X-File-Size (byte length).
 */
import { eq } from "drizzle-orm";
import { canReadBlob, loadSubject } from "@/server/authz";
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { blobs } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import { route } from "@/server/http";
import { BlobIntegrityError, BlobNotFoundError, isSha256 } from "@/server/storage/blobs";

type Params = { params: Promise<{ hash: string }> };

const SERVABLE = new Set(["model/gltf-binary", "model/gltf+json", "image/png", "image/webp", "image/jpeg"]);
const CACHE = "private, max-age=31536000, immutable";

async function serve(req: Request, params: Params["params"], withBody: boolean): Promise<Response> {
  const { hash } = await params;
  if (!isSha256(hash)) throw new AppError("invalid_id", "malformed blob hash");
  const ctx = getContext();
  const subject = loadSubject(ctx.db, await getViewer());
  const meta = ctx.db.select().from(blobs).where(eq(blobs.hash, hash)).get();
  if (!meta || !canReadBlob(ctx.db, subject, hash)) throw new AppError("not_found", "file not found");
  const etag = `"${hash}"`;
  const headers = new Headers({
    ETag: etag,
    "Cache-Control": CACHE,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  const inm = req.headers.get("if-none-match");
  if (inm && inm.split(",").some((t) => t.trim() === etag || t.trim() === `W/${etag}`)) return new Response(null, { status: 304, headers });
  let bytes: Buffer;
  try {
    bytes = await ctx.blobs.read(hash);
  } catch (err) {
    if (err instanceof BlobNotFoundError) {
      console.error(`[blobs] ${hash} is recorded but missing from the store`);
      throw new AppError("not_found", "file not found");
    }
    if (err instanceof BlobIntegrityError) {
      console.error(`[blobs] ${hash} failed verification`);
      throw new AppError("blob_corrupt", "file failed integrity verification");
    }
    throw err;
  }
  const type = SERVABLE.has(meta.contentType) ? meta.contentType : "application/octet-stream";
  headers.set("Content-Type", type);
  headers.set("Content-Length", String(bytes.byteLength));
  // Next streams route responses chunked (and gzips them), dropping Content-Length; three's FileLoader reads
  // X-File-Size first, so 3D loading shows real progress (src/three/asset.ts) on slow phone connections too.
  headers.set("X-File-Size", String(bytes.byteLength));
  headers.set("Content-Disposition", type === "application/octet-stream" ? "attachment" : "inline");
  const body = withBody ? new Uint8Array(new ArrayBuffer(bytes.byteLength)) : null;
  body?.set(bytes);
  return new Response(body, { status: 200, headers });
}

export const GET = route(async (req: Request, { params }: Params) => serve(req, params, true));
export const HEAD = route(async (req: Request, { params }: Params) => serve(req, params, false));
