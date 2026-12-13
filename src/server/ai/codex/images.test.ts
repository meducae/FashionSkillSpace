import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { imageForModel } from "./images";

async function png(pixels: number[][], width: number, height: number, channels: 3 | 4): Promise<Uint8Array> {
  return new Uint8Array(await sharp(Buffer.from(pixels.flat()), { raw: { width, height, channels } }).png().toBuffer());
}

async function firstPixel(data: Uint8Array) {
  const { data: raw, info } = await sharp(data).raw().toBuffer({ resolveWithObject: true });
  return { pixel: Array.from(raw.slice(0, info.channels)), channels: info.channels };
}

describe("imageForModel", () => {
  it("flattens a transparent render onto the neutral grey ground", async () => {
    // 2×1: a transparent pixel (ground) and an opaque charcoal pixel (garment)
    const out = await imageForModel(await png([[0, 0, 0, 0], [40, 40, 40, 255]], 2, 1, 4));
    expect(out.flattened).toBe(true);
    expect(out.ext).toBe("png");
    const { pixel, channels } = await firstPixel(out.data);
    expect(channels).toBe(3);
    expect(pixel).toEqual([0x77, 0x77, 0x77]);
  });

  it("leaves opaque images untouched, alpha channel or not", async () => {
    const rgba = await png([[227, 224, 217, 255]], 1, 1, 4);
    const rgb = await png([[227, 224, 217]], 1, 1, 3);
    for (const input of [rgba, rgb]) {
      const out = await imageForModel(input);
      expect(out.flattened).toBe(false);
      expect(out.data).toBe(input);
    }
  });

  it("passes undecodable bytes through instead of failing the review", async () => {
    const junk = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const out = await imageForModel(junk);
    expect(out).toEqual({ data: junk, ext: "png", flattened: false });
  });
});
