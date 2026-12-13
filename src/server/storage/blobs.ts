/**
 * Content-addressed blob store (architecture §2–§3). OWNER: atelier-platform.
 *
 * Layout: <root>/sha256/ab/cd/<hash>. Files are immutable (written once, mode 0444).
 * - put(): hash → write to a temp file in the target dir → fsync → rename (atomic) → fsync dir.
 *   Re-putting identical bytes is a no-op; a corrupt existing file is replaced.
 * - read(): verifies sha256(bytes) === hash before returning. A per-process cache remembers files already
 *   verified (keyed by size + mtime), so hot blobs are not re-hashed on every request.
 * This module knows nothing about the DB or permissions — see src/server/services/blobs.ts.
 */
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { blobsDir } from "../env";

export const SHA256_RE = /^[a-f0-9]{64}$/;

export function isSha256(value: unknown): value is string {
  return typeof value === "string" && SHA256_RE.test(value);
}

export function sha256(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export class BlobNotFoundError extends Error {
  readonly code = "blob_missing";
  constructor(readonly hash: string) {
    super(`blob ${hash} is not in the store`);
  }
}

export class BlobIntegrityError extends Error {
  readonly code = "blob_corrupt";
  constructor(
    readonly hash: string,
    readonly actual: string,
  ) {
    super(`blob ${hash} failed verification (content hashes to ${actual})`);
  }
}

export interface BlobStat {
  size: number;
  mtimeMs: number;
}

export interface BlobStore {
  readonly root: string;
  pathFor(hash: string): string;
  put(bytes: Uint8Array): Promise<{ hash: string; size: number; created: boolean }>;
  has(hash: string): Promise<boolean>;
  stat(hash: string): Promise<BlobStat | null>;
  /** Bytes, verified against the hash. Throws BlobNotFoundError / BlobIntegrityError. */
  read(hash: string): Promise<Buffer>;
  /** Absolute path of a verified blob (for tools that need a file, e.g. the AI bridge's `-i <png>`). */
  verifiedPath(hash: string): Promise<string>;
}

const VERIFIED_CACHE_LIMIT = 4096;

export function createBlobStore(root: string): BlobStore {
  const verified = new Map<string, string>(); // hash → `${size}:${mtimeMs}`

  function assertHash(hash: string) {
    if (!isSha256(hash)) throw new TypeError(`invalid blob hash: ${String(hash).slice(0, 80)}`);
  }

  function pathFor(hash: string): string {
    assertHash(hash);
    return path.join(root, "sha256", hash.slice(0, 2), hash.slice(2, 4), hash);
  }

  function remember(hash: string, st: BlobStat) {
    if (verified.size >= VERIFIED_CACHE_LIMIT) verified.delete(verified.keys().next().value as string);
    verified.set(hash, `${st.size}:${st.mtimeMs}`);
  }

  async function stat(hash: string): Promise<BlobStat | null> {
    try {
      const st = await fsp.stat(pathFor(hash));
      return st.isFile() ? { size: st.size, mtimeMs: st.mtimeMs } : null;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }

  async function read(hash: string): Promise<Buffer> {
    const file = pathFor(hash);
    let bytes: Buffer;
    let st: fs.Stats;
    try {
      [bytes, st] = await Promise.all([fsp.readFile(file), fsp.stat(file)]);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") throw new BlobNotFoundError(hash);
      throw err;
    }
    const key = `${st.size}:${st.mtimeMs}`;
    if (verified.get(hash) !== key || bytes.length !== st.size) {
      const actual = sha256(bytes);
      if (actual !== hash) {
        verified.delete(hash);
        throw new BlobIntegrityError(hash, actual);
      }
      remember(hash, { size: st.size, mtimeMs: st.mtimeMs });
    }
    return bytes;
  }

  async function writeAtomic(hash: string, bytes: Uint8Array) {
    const file = pathFor(hash);
    const dir = path.dirname(file);
    await fsp.mkdir(dir, { recursive: true });
    const tmp = path.join(dir, `.tmp-${hash.slice(0, 12)}-${randomBytes(6).toString("hex")}`);
    const handle = await fsp.open(tmp, "wx", 0o644);
    try {
      await handle.writeFile(bytes);
      await handle.sync();
    } finally {
      await handle.close();
    }
    try {
      await fsp.chmod(tmp, 0o444);
      await fsp.rename(tmp, file);
    } catch (err) {
      await fsp.rm(tmp, { force: true });
      throw err;
    }
    try {
      const dirHandle = await fsp.open(dir, "r");
      await dirHandle.sync().finally(() => dirHandle.close());
    } catch {
      // Directory fsync is best-effort (not supported on every platform/filesystem).
    }
  }

  async function put(bytes: Uint8Array) {
    const hash = sha256(bytes);
    const existing = await stat(hash);
    if (existing && existing.size === bytes.length) {
      try {
        await read(hash);
        return { hash, size: bytes.length, created: false };
      } catch (err) {
        if (!(err instanceof BlobIntegrityError)) throw err;
        // Corrupt copy on disk: replace it with the verified bytes below.
      }
    }
    await writeAtomic(hash, bytes);
    const st = await stat(hash);
    if (st) remember(hash, st);
    return { hash, size: bytes.length, created: true };
  }

  return {
    root,
    pathFor,
    put,
    stat,
    read,
    async has(hash) {
      return (await stat(hash)) !== null;
    },
    async verifiedPath(hash) {
      await read(hash);
      return pathFor(hash);
    },
  };
}

const holder = globalThis as typeof globalThis & { __atelierBlobs?: BlobStore };

/** The process-wide store for $ATELIER_DATA_DIR/blobs. */
export function getBlobStore(): BlobStore {
  const root = blobsDir();
  if (!holder.__atelierBlobs || holder.__atelierBlobs.root !== root) holder.__atelierBlobs = createBlobStore(root);
  return holder.__atelierBlobs;
}

/* ------------------------------------------------------------------ */
/* Content sniffing — never trust a client-declared content type       */
/* ------------------------------------------------------------------ */

export type BlobContentType = "model/gltf-binary" | "model/gltf+json" | "image/png" | "image/webp" | "image/jpeg";

const startsWith = (bytes: Uint8Array, sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);

/** Detect the content type from magic bytes; null for anything we do not serve. */
export function sniffContentType(bytes: Uint8Array): BlobContentType | null {
  if (bytes.length >= 12 && startsWith(bytes, [0x67, 0x6c, 0x54, 0x46])) return "model/gltf-binary"; // "glTF"
  if (bytes.length >= 8 && startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (bytes.length >= 12 && startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return "image/webp";
  if (bytes.length >= 3 && startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  // Self-contained .gltf (JSON). Only a light check here; the asset pipeline validates fully.
  const head = Buffer.from(bytes.subarray(0, 64)).toString("utf8").trimStart();
  if (head.startsWith("{") && Buffer.from(bytes.subarray(0, 4096)).toString("utf8").includes('"asset"'))
    return "model/gltf+json";
  return null;
}

/** Pixel size of a PNG / WebP / JPEG, or null if it cannot be read. */
export function imageDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = sniffContentType(bytes);
  try {
    if (type === "image/png" && buf.length >= 24) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (type === "image/webp" && buf.length >= 30) {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8X") return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    }
    if (type === "image/jpeg") {
      let offset = 2;
      while (offset + 9 < buf.length) {
        if (buf[offset] !== 0xff) return null;
        const marker = buf[offset + 1];
        const length = buf.readUInt16BE(offset + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
          return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
        offset += 2 + length;
      }
    }
  } catch {
    return null;
  }
  return null;
}
