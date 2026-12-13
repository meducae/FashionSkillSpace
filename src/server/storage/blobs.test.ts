import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BlobIntegrityError, BlobNotFoundError, createBlobStore, imageDimensions, isSha256, sha256, sniffContentType } from "./blobs";

const PNG_1x1 = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000040000000200806000000a0b5e3f40000000d49444154789c636001000000ffff03000006000557bfabd40000000049454e44ae426082",
  "hex",
);

describe("content-addressed blob store", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "atelier-blobs-"));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("stores by sha256, dedupes, verifies on read, leaves no temp files", async () => {
    const store = createBlobStore(dir);
    const bytes = new TextEncoder().encode("hello atelier");
    const a = await store.put(bytes);
    const b = await store.put(bytes);
    expect(a.hash).toBe(sha256(bytes));
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(store.pathFor(a.hash)).toBe(path.join(dir, "sha256", a.hash.slice(0, 2), a.hash.slice(2, 4), a.hash));
    expect(Buffer.from(await store.read(a.hash)).toString()).toBe("hello atelier");
    const leftovers = fs.readdirSync(path.dirname(store.pathFor(a.hash))).filter((f) => f.startsWith(".tmp-"));
    expect(leftovers).toEqual([]);
    expect((fs.statSync(store.pathFor(a.hash)).mode & 0o777).toString(8)).toBe("444");
  });

  it("detects corruption and repairs it on the next put", async () => {
    const store = createBlobStore(dir);
    const bytes = new TextEncoder().encode("original bytes");
    const { hash } = await store.put(bytes);
    const file = store.pathFor(hash);
    fs.chmodSync(file, 0o644);
    fs.writeFileSync(file, "tampered bytes"); // same length, different content
    await expect(createBlobStore(dir).read(hash)).rejects.toBeInstanceOf(BlobIntegrityError);
    await store.put(bytes);
    expect(Buffer.from(await createBlobStore(dir).read(hash)).toString()).toBe("original bytes");
  });

  it("rejects unknown and malformed hashes", async () => {
    const store = createBlobStore(dir);
    await expect(store.read("a".repeat(64))).rejects.toBeInstanceOf(BlobNotFoundError);
    expect(() => store.pathFor("../../etc/passwd")).toThrow(TypeError);
    expect(isSha256("A".repeat(64))).toBe(false);
    expect(isSha256("a".repeat(63))).toBe(false);
  });

  it("sniffs content types from bytes, never from names", () => {
    expect(sniffContentType(PNG_1x1)).toBe("image/png");
    expect(imageDimensions(PNG_1x1)).toEqual({ width: 64, height: 32 });
    expect(sniffContentType(new TextEncoder().encode("glTF\u0002\u0000\u0000\u0000xxxx"))).toBe("model/gltf-binary");
    expect(sniffContentType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffContentType(new TextEncoder().encode("<html><script>"))).toBeNull();
  });
});
