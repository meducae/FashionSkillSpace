import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { getBounds, prune } from "@gltf-transform/functions";
import sharp from "sharp";
import { z } from "zod";
import {
  ASSET_KINDS, assetLicenseSchema, fabricMaterialSchema, libraryCatalogSchema, localizedTextSchema,
  type LibraryCatalog, type FabricMaterial, type AssetLicense,
} from "../src/contracts/asset";
import { textiles, writeTextileInputs } from "./textiles-ikat";
import { processAsset } from "../src/three/server/process-asset";

const inbox = "assets-lab";
const publicRoot = "public/library";
const id = z.string().regex(/^[a-z0-9-]+$/);
const file = z.object({ filename: z.string().regex(/^[a-zA-Z0-9_-]+\.[a-z0-9]+$/),
  url: z.url().startsWith("https://").optional(), sha256: z.string().regex(/^[a-f0-9]{64}$/) });
const base = z.object({ id, license: assetLicenseSchema, files: z.record(z.string(), file) });
const model = base.extend({ kind: z.enum(ASSET_KINDS), category: z.string(), name: localizedTextSchema,
  curate: z.object({ height: z.number().positive(), hem: z.number(), yaw: z.number().optional(),
    slots: z.array(z.object({ name: z.string(), material: z.number().int().nonnegative(), mesh: z.string().optional(),
      color: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional() })).optional(),
    omitNodes: z.array(z.string()).optional() }).optional() });
const fabric = base.merge(fabricMaterialSchema.pick({ category: true, name: true, description: true,
  defaults: true, tileSizeCm: true, tintable: true })).extend({ kind: z.literal("fabric"),
  sourceTileHeightCm: z.number().positive().optional(),
  crop: z.object({ left: z.number().int(), top: z.number().int(), width: z.number().int(), height: z.number().int() }).optional() });
const sources = z.array(z.union([model, fabric, base.extend({ kind: z.literal("environment") })]));
type Recipe = z.infer<typeof model>["curate"];
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
async function save(path: string, bytes: Uint8Array | string) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = path + "." + randomUUID() + ".tmp";
  await writeFile(temporary, bytes);
  await rename(temporary, path);
}
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

async function sourceBytes(sourceId: string, spec: z.infer<typeof file>, download: boolean) {
  const path = join(inbox, sourceId, spec.filename);
  let bytes: Buffer;
  try { bytes = await readFile(path); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    if (!download) throw error;
    if (spec.url) {
      const res = await fetch(spec.url, { headers: { "User-Agent": "ATELIER-3D asset catalog" } });
      if (!res.ok) throw new Error(`Download ${res.status}: ${spec.url}`);
      bytes = Buffer.from(await res.arrayBuffer());
      if (digest(bytes) === spec.sha256) await save(path, bytes);
    } else {
      const recipe = textiles.find(textile => textile.id === sourceId);
      if (!recipe) throw new Error("No generator for " + sourceId);
      await writeTextileInputs(recipe);
      bytes = await readFile(path);
    }
  }
  if (digest(bytes) !== spec.sha256) throw new Error("Source checksum mismatch: " + path);
  return bytes;
}

// Trusted, pinned library sources only. Upload processing never changes authored slot order.
async function fitSample(bytes: Uint8Array, recipe: Recipe) {
  if (!recipe) return bytes;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.readBinary(bytes);
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const originals = root.listMaterials();
  for (const node of root.listNodes()) if (recipe.omitNodes?.includes(node.getName())) node.dispose();
  if (recipe.slots) {
    const slots = recipe.slots.map((slot) => {
      const material = originals[slot.material].clone().setName(slot.name);
      if (slot.color) {
        const rgb = [1, 3, 5].map((i) => parseInt(slot.color!.slice(i, i+2), 16)/255);
        const linear = rgb.map((n) => n <= .04045 ? n/12.92 : ((n+.055)/1.055)**2.4);
        material.setBaseColorFactor([linear[0], linear[1], linear[2], 1]);
      }
      return { ...slot, output: material };
    });
    for (const mesh of root.listMeshes()) {
      for (const primitive of mesh.listPrimitives()) {
        const index = originals.indexOf(primitive.getMaterial()!);
        const matches = slots.filter((slot) => slot.material === index);
        const slot = matches.find((s) => s.mesh && new RegExp(s.mesh).test(mesh.getName())) ?? matches.find((s) => !s.mesh);
        if (slot) primitive.setMaterial(slot.output);
        else primitive.dispose();
      }
      if (!mesh.listPrimitives().length) mesh.dispose();
    }
    for (const material of originals) material.dispose();
  }
  await doc.transform(prune({ keepAttributes: true, keepIndices: true, keepSolidTextures: true }));
  const wrapper = doc.createNode("Studio fit");
  for (const node of scene.listChildren()) wrapper.addChild(node);
  scene.addChild(wrapper);
  const angle = (recipe.yaw ?? 0) * Math.PI / 360;
  wrapper.setRotation([0, Math.sin(angle), 0, Math.cos(angle)]);
  const b = getBounds(scene);
  const scale = recipe.height/(b.max[1]-b.min[1]);
  wrapper.setScale([scale, scale, scale]).setTranslation([
    -(b.min[0]+b.max[0])*scale/2, recipe.hem-b.min[1]*scale, -(b.min[2]+b.max[2])*scale/2,
  ]);
  return io.writeBinary(doc);
}

// Resize the embedded images before the standard asset processor encodes its final WebP.
async function accessoryInput(source: Uint8Array) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.readBinary(source);
  for (const texture of doc.getRoot().listTextures()) {
    const image = texture.getImage();
    if (!image) continue;
    const [w,h] = texture.getSize() ?? [0,0];
    if (Math.max(w,h) <= 1024) continue;
    const resized = await sharp(image).resize({width:1024,height:1024,fit:"inside",withoutEnlargement:true}).png().toBuffer();
    texture.setImage(resized).setMimeType("image/png").setURI("");
  }
  return io.writeBinary(doc);
}

// Work on the encoded colour map so catalog rebuilds reproduce the original migration.
async function neutralAlbedo(webp: Buffer) {
  const target = 0.8;
  const { data, info } = await sharp(webp).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const pixels = info.width * info.height;
  const lightness = new Float32Array(pixels);
  const sums = [0, 0, 0];
  const histogram = new Map<number, number>();
  for (let i = 0; i < pixels; i++) {
    const [r, g, b] = [data[3*i], data[3*i+1], data[3*i+2]];
    sums[0] += r;
    sums[1] += g;
    sums[2] += b;
    lightness[i] = (0.2126*r + 0.7152*g + 0.0722*b) / 255;
    const level = Math.max(lightness[i], 1e-4);
    histogram.set(level, (histogram.get(level) ?? 0) + 1);
  }
  let low = 0.02, high = 8;
  for (let pass = 0; pass < 40; pass++) {
    const mid = (low + high) / 2;
    let sum = 0;
    for (const [level, count] of histogram) sum += count * level ** mid;
    if (sum / pixels > target) low = mid;
    else high = mid;
  }
  const gamma = (low + high) / 2;
  const grey = Buffer.alloc(pixels);
  for (let i = 0; i < pixels; i++) grey[i] = Math.round(255 * Math.max(lightness[i], 1e-4) ** gamma);
  const color = "#" + sums.map((sum) => Math.min(255, Math.round(sum / pixels / target))
    .toString(16).padStart(2, "0")).join("");
  const map = await sharp(grey, { raw: { width: info.width, height: info.height, channels: 1 } })
    .webp({ quality: 89, effort: 4 }).toBuffer();
  return { map, color };
}

async function prepare(download: boolean, only?: Set<string>) {
  const entries = sources.parse(JSON.parse(await readFile(join(publicRoot, "sources.json"), "utf8")));
  if (new Set(entries.map((r) => r.id)).size !== entries.length) throw new Error("Duplicate asset id.");
  const catalog: LibraryCatalog = { schema: "atelier/library-catalog@1", garments: [], accessories: [],
    mannequins: [], materials: [], environments: [] };
  const merged = only ? libraryCatalogSchema.parse(JSON.parse(await readFile(join(publicRoot,"catalog.json"),"utf8"))) : catalog;
  if (only) {
    const published = new Set([...merged.garments,...merged.accessories,...merged.mannequins,...merged.materials,...merged.environments].map(item=>item.id));
    for (const id of only) {
      const entry = entries.find(item => item.id === id);
      if (!entry || (!published.has(id) && !(entry.kind === "fabric" && entry.license.license === "Original")))
        throw new Error("Unknown published source: " + id);
    }
  }
  for (const r of entries) {
    const { id, license } = r;
    if (only && !only.has(id)) continue;
    console.log("Preparing", id);
    const read = (slot: string) => sourceBytes(id, r.files[slot], download);
    if (r.kind === "environment") {
      const file = `/library/environments/${id}.hdr`;
      await save("public"+file, await read("environment"));
      catalog.environments.push({ id, file, license });
    } else if (r.kind === "fabric") {
      const prefix = `/library/materials/${id}`;
      const defaults = { ...r.defaults };
      if (id === "crepe-satin") Object.assign(defaults, {roughness: 0.80, sheen: 0.45, sheenRoughness: 0.45});
      if (["wool-boucle", "linen", "denim", "suede"].includes(id)) defaults.roughness = 1;
      const maps: FabricMaterial["maps"] = { baseColor: null, normal: null, roughness: null, ao: null };
      for (const slot of Object.keys(maps) as (keyof typeof maps)[]) {
        if (!r.files[slot]) continue;
        const bytes = await read(slot);
        let img = sharp(bytes);
        if (r.crop && slot === "baseColor") {
          const tile = await img.extract(r.crop).resize(512, 512).removeAlpha().png().toBuffer();
          const [horizontal, vertical, both] = await Promise.all([sharp(tile).flop().png().toBuffer(),
            sharp(tile).flip().png().toBuffer(), sharp(tile).flip().flop().png().toBuffer()]);
          img = sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#000" } }).composite(
            [tile, horizontal, vertical, both].map((input, i) => ({ input, left: (i%2)*512, top: Math.floor(i/2)*512 })));
        }
        maps[slot] = prefix + "/" + slot + ".webp";
        // Generated inputs are final lossless data maps. Preserve the yarns and numeric PBR channels.
        let encoded = !r.files[slot].url && !r.crop && !r.tintable ? bytes : await img.webp({ quality: slot === "normal" ? 95 : 89,
          nearLossless: slot === "normal", effort: 4 }).toBuffer();
        if (slot === "baseColor" && r.tintable) {
          const neutral = await neutralAlbedo(encoded);
          encoded = neutral.map;
          defaults.color = neutral.color;
        }
        await save("public"+maps[slot], encoded);
      }
      catalog.materials.push({ id, license, maps, category: r.category, name: r.name, description: r.description,
        defaults, tileSizeCm: r.tileSizeCm, tintable: r.tintable, thumbnail: prefix+"/thumbnail.webp" });
    } else {
      const prefix = `/library/models/${id}`;
      const source = await fitSample(await read("model"), r.curate);
      const input = r.kind === "accessory" ? await accessoryInput(source) : source;
      const { manifest, optimized } = await processAsset(input, { filename: id+".glb", kind: r.kind });
      if (r.kind === "accessory") {
        manifest.originalBytes = source.byteLength;
        const jsonLength = new DataView(source.buffer,source.byteOffset).getUint32(12,true);
        manifest.generator = JSON.parse(new TextDecoder().decode(source.subarray(20,20+jsonLength))).asset.generator ?? null;
      }
      if (id === "dress-midi") {
        // Published ids are versioned references. Only correct the display labels.
        for (const part of manifest.parts) {
          if (part.id === "p0-body") part.name = "trim";
          if (part.id === "p1-trim") part.name = "body";
        }
      }
      await save("public"+prefix+"/model.glb", optimized);
      const collection = r.kind === "garment" ? catalog.garments : r.kind === "accessory" ? catalog.accessories : catalog.mannequins;
      collection.push({ id, kind: r.kind, name: r.name, category: r.category, manifest, file: prefix+"/model.glb",
        thumbnail: prefix+"/thumbnail.webp", license });
    }
  }
  // A targeted rebuild updates published records in place without publishing staged garments.
  if (only) {
    const refresh = <T extends {id:string}>(current:T[], updates:T[]) => {
      for (const item of updates) {
        const index=current.findIndex(entry=>entry.id===item.id);
        if (index < 0) current.push(item);
        else current[index] = item;
      }
    };
    refresh(merged.garments,catalog.garments); refresh(merged.accessories,catalog.accessories);
    refresh(merged.mannequins,catalog.mannequins); refresh(merged.materials,catalog.materials);
    refresh(merged.environments,catalog.environments);
  }
  await save(join(inbox, "preview-catalog.json"), json(libraryCatalogSchema.parse(merged)));
  return merged;
}

async function validThumbnail(input: Buffer | string) {
  const image = sharp(input);
  const { format, width, height, hasAlpha } = await image.metadata();
  if (format !== "webp" || width !== 640 || height !== 640 || !hasAlpha) return false;
  const alpha = await image.extractChannel("alpha").raw().toBuffer();
  const corners = [0, width - 1, width * (height - 1), width * height - 1];
  return corners.every((index) => alpha[index] === 0) && alpha.some((value) => value > 0);
}

const licenseUrls: Record<AssetLicense["license"], string | null> = {
  "CC0-1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC-BY-4.0": "https://creativecommons.org/licenses/by/4.0/",
  MIT: "https://opensource.org/license/mit",
  "Apache-2.0": "https://www.apache.org/licenses/LICENSE-2.0",
  "OFL-1.1": "https://openfontlicense.org/open-font-license-official-text/",
  Unsplash: "https://unsplash.com/license",
  Pexels: "https://www.pexels.com/license/",
  Original: null,
};

async function publish(catalog: LibraryCatalog, only?: Set<string>) {
  const items = [...catalog.garments, ...catalog.accessories, ...catalog.mannequins, ...catalog.materials];
  const previewSource = await readFile("src/app/internal/library/preview.tsx");
  const environmentHash = digest(await readFile("public"+catalog.environments[0].file));
  for (const entry of items) {
    if (only && !only.has(entry.id)) continue;
    const resources = "file" in entry ? [entry.file] : Object.values(entry.maps).filter((v): v is string => !!v);
    const hash = createHash("sha256").update(previewSource).update(environmentHash).update(json(entry));
    for (const url of resources) hash.update(await readFile("public"+url));
    const key = hash.digest("hex");
    const stamp = join(inbox, entry.id, "thumbnail.sha256");
    const saved = await readFile(stamp, "utf8").catch(() => "");
    const thumbnail = "public" + entry.thumbnail;
    if (saved === key && await validThumbnail(thumbnail).catch(() => false)) continue;
    const out = `${inbox}/${entry.id}/studio.png`;
    const params = new URLSearchParams({ url: "http://127.0.0.1:3006/internal/library?staging=1&id=" + entry.id,
      width: "640", height: "640", alpha: "1", out, wait: "ready", timeout: "60000" });
    const res = await fetch("http://127.0.0.1:3099/shot?" + params);
    const shot = await res.json();
    if (!shot.ok || shot.errors?.length || shot.console?.some((m: { type: string }) => m.type === "error")) {
      throw new Error("Studio render failed for " + entry.id + ": " + JSON.stringify(shot));
    }
    const encoded = await sharp(out).webp({ quality: 92, alphaQuality: 100 }).toBuffer();
    if (!await validThumbnail(encoded)) throw new Error("Invalid transparent WebP thumbnail for " + entry.id);
    await save(thumbnail, encoded);
    await save(stamp, key);
    console.log("Rendered", entry.id, shot.ms, "ms");
  }
  const credits = ["# ATELIER 3D library credits", "", "Each record identifies the source work and its studio derivative.", ""];
  for (const { id, license: l } of [...items, ...catalog.environments]) {
    const url = licenseUrls[l.license];
    const label = url ? `[${l.license}](${url})` : l.license;
    credits.push("## " + l.title + " (" + id + ")", "", `${l.author}. ${label}. [Source](${l.sourceUrl}).`, "");
    if (l.attribution) credits.push(l.attribution, "");
    else if (l.license === "CC0-1.0") credits.push("Attribution is optional under CC0.", "");
    if (l.modifications) credits.push(l.modifications, "");
    else if (l.license === "Original" && l.sourceUrl.endsWith("/scripts/textiles-ikat.ts"))
      credits.push("Procedural, own code (ATELIER 3D). Cultural reference: the atlas and adras of Margilan.", "");
    else if (l.license !== "Original") credits.push("Distributed as downloaded.", "");
  }
  await save(join(publicRoot, "CREDITS.md"), credits.join("\n"));
  await save(join(publicRoot, "catalog.json"), json(libraryCatalogSchema.parse(catalog)));
}

async function main() {
  const ids=process.argv.find(arg=>arg.startsWith("--only="))?.slice(7);
  const only=ids ? new Set(ids.split(",")) : undefined;
  const catalog = process.argv.includes("--render-only")
    ? libraryCatalogSchema.parse(JSON.parse(await readFile(join(inbox, "preview-catalog.json"), "utf8")))
    : await prepare(process.argv.includes("--download"),only);
  if (!process.argv.includes("--prepare-only")) await publish(catalog,only);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error); process.exitCode = 1; });
}
