/**
 * Images for the model. Version previews are transparent garments (v2, identity §11); how a model pipeline fills
 * transparency is undefined (black would swallow a charcoal garment), so renders with alpha are flattened onto a
 * neutral 18 % grey ground for the copy the model sees. Stored previews are never changed. OWNER: atelier-ai.
 */
import sharp from "sharp";

/** Photographic mid-grey (≈18 % reflectance in sRGB): neutral for judging both light and dark cloth. */
export const MODEL_IMAGE_GROUND = "#777777";

export type ModelImageExt = "png" | "jpg" | "webp";

function sniff(data: Uint8Array): ModelImageExt {
  return data[0] === 0x89 ? "png" : data[0] === 0xff ? "jpg" : "webp";
}

/** The bytes to attach for the model: opaque images unchanged; images with any transparency flattened to PNG. */
export async function imageForModel(data: Uint8Array): Promise<{ data: Uint8Array; ext: ModelImageExt; flattened: boolean }> {
  const ext = sniff(data);
  if (ext === "jpg") return { data, ext, flattened: false };
  try {
    const image = sharp(data);
    const meta = await image.metadata();
    if (!meta.hasAlpha) return { data, ext, flattened: false };
    const { isOpaque } = await image.stats();
    if (isOpaque) return { data, ext, flattened: false };
    const flat = await sharp(data).flatten({ background: MODEL_IMAGE_GROUND }).png().toBuffer();
    return { data: new Uint8Array(flat), ext: "png", flattened: true };
  } catch {
    // Undecodable here: send the bytes as they are (the behaviour before flattening) rather than fail the review.
    return { data, ext, flattened: false };
  }
}
