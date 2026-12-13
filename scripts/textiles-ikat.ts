// npx tsx scripts/textiles-ikat.ts — regenerate the four inputs and their pinned source records.
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import type { LocalizedText } from "../src/contracts/asset";

const size = 2048;
const widthCm = 40;
const pixelCm = widthCm / size;
const tau = Math.PI * 2;
const sourceUrl = "https://github.com/meducae/FashionSkillSpace/blob/atelier-mvp/scripts/textiles-ikat.ts";
const sourcePath = "public/library/sources.json";
const rgb = (hex: string) => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
const wrap = (value: number, period: number) => value - period * Math.floor(value / period);

// Masks are dyebaths, not blended RGB inks. A re-tied bundle can enter two baths.
const resist = 0, red = 1, yellow = 2, blue = 4, key = 8, light = 16;
type Recipe = {
  id: string; seed: number; weave: "adras" | "atlas"; name: LocalizedText;
  baths: Record<number, string>; motif: (x: number, y: number) => number;
};

// Pairs of 12 cm almonds. The narrow end bends inwards while the bulb stays round.
function almond(x: number, y: number) {
  const row = Math.floor(y / 20);
  const v = wrap(y, 20) / 20;
  const spine = 10 + 3.8 * v ** 3 - 1.3 * Math.sin(tau * v / 2);
  const radius = 7.5 * Math.sin(Math.PI * v) ** 0.70 * (1.17 - 0.77 * v);
  const distance = Math.abs(x - spine);
  if (distance < radius * 0.28) return row ? red | yellow : yellow;
  if (distance < radius * 0.46) return red;
  if (distance < radius * 0.69) return resist;
  if (distance < radius * 0.87) return row ? yellow : red | yellow;
  if (distance < radius) return key;
  // A shorter pendant sits in the negative space between each almond pair.
  const jewel = x / 2.8 + Math.abs(wrap(y + 4, 20) - 10) / 5;
  return jewel < 0.53 ? key : jewel < 1 ? yellow : red;
}

// Two 16 cm amulet columns. A nested lozenge tapers into a suspended tail.
function amulet(x: number, y: number) {
  const row = Math.floor(y / 20);
  const v = wrap(y, 20);
  const dx = Math.abs(x - 10);
  const body = dx / 8.25 + Math.abs(v - 8) / 7.7;
  if (body < 0.24) return red;
  if (body < 0.44) return row ? light : red | blue;
  if (body < 0.63) return resist;
  if (body < 0.82) return row ? red | blue : light;
  if (body < 1) return resist;
  if (dx / 1.8 + Math.abs(v - 16.0) / 3.5 < 1) return light;
  const pendant = Math.abs(20 - x) / 2.7 + Math.abs(v - 15) / 4.5;
  return pendant < 0.56 ? red | blue : pendant < 1 ? red : blue;
}

// 20 cm satin lozenge chains framing crowned anor, with a leaf-green overdye.
function pomegranate(x: number, y: number) {
  const v = wrap(y + 10, 20) - 10;
  const diamond = Math.abs(x - 10) / 10 + Math.abs(v) / 10;
  if (diamond > 1.57) return y < 20 ? yellow | blue : red;
  if (diamond > 1.39) return resist;
  if (diamond > 1.13) return light;
  if (diamond > 0.99) return key;
  const dx = x - 10;
  const bulb = (dx / 4.35) ** 2 + ((v - 0.9) / 4.7) ** 2;
  const crown = v < -2.5 && v > -6 + 0.85 * Math.abs(Math.sin(dx * 2.4))
    && Math.abs(dx) < 0.7 - 0.34 * v;
  if (crown || bulb < 0.54) return red;
  return bulb < 1 ? light : resist;
}

// A mirrored pair of lightning columns, each 20 cm wide.
function lightning(x: number, y: number) {
  const zig = 0.5 * Math.abs(wrap(y + 4, 40) - 20);
  const band = wrap(x - 1.25 * zig, 10);
  if (band < 1.20) return resist;
  if (band < 3.55) return red;
  if (band < 4.55) return yellow;
  if (band < 6.10) return blue;
  if (band < 8.75) return yellow | blue;
  return yellow;
}

export const textiles: Recipe[] = [
  { id: "adras-madder-saffron", seed: 3719, weave: "adras", motif: almond,
    name: { en: "Adras · Madder & saffron", ru: "Адрас · Марена и шафран", uz: "Adras · Roʻyan va zaʼfaron" },
    baths: { [resist]: "EFE6D2", [yellow]: "E0B23A", [red]: "B0262C", [key]: "2A1A17", [red | yellow]: "C8452A" } },
  { id: "adras-indigo-night", seed: 9811, weave: "adras", motif: amulet,
    name: { en: "Adras · Indigo night", ru: "Адрас · Ночь индиго", uz: "Adras · Indigo tun" },
    baths: { [resist]: "EDE6D6", [blue]: "1E2A5A", [light]: "3F5E9A", [red]: "A8303A", [red | blue]: "4A2340" } },
  { id: "atlas-pomegranate", seed: 6673, weave: "atlas", motif: pomegranate,
    name: { en: "Atlas · Pomegranate", ru: "Хан-атлас · Гранат", uz: "Atlas · Anor" },
    baths: { [resist]: "F1E8D8", [red]: "7E1830", [light]: "C84F67", [key]: "1C1616", [yellow | blue]: "3D6B3A" } },
  { id: "atlas-khan-festive", seed: 9421, weave: "atlas", motif: lightning,
    name: { en: "Atlas · Khan festive", ru: "Хан-атлас · Праздничный", uz: "Atlas · Bayramona xonatlas" },
    baths: { [resist]: "F3EEE4", [red]: "B21E4B", [yellow]: "E8C12F", [blue]: "161B33", [yellow | blue]: "1E7A4C" } },
];

const descriptions = {
  adras: {
    en: "A digital adras. We drew this warp ikat in code after the half-silk cloth of the Fergana Valley. A visual material with fine weft ribs.",
    ru: "Цифровой адрас. Рисунок иката по основе создан программно по мотивам полушёлковых тканей Ферганской долины. На поверхности виден тонкий поперечный рубчик.",
    uz: "Raqamli adras. Tanda ikati naqshini Fargʻona vodiysining yarim ipak matolaridan ilhomlanib kodda chizdik. Mayda arqoq yoʻllari koʻrinadi.",
  },
  atlas: {
    en: "A digital atlas. We drew this warp ikat in code after the silk satin of the Fergana Valley. A visual material with a soft lengthwise lustre.",
    ru: "Цифровой хан-атлас. Рисунок иката по основе создан программно по мотивам шёлкового атласа Ферганской долины. Вдоль основы виден мягкий блеск.",
    uz: "Raqamli atlas. Tanda ikati naqshini Fargʻona vodiysining ipak atlasidan ilhomlanib kodda chizdik. Tanda boʻylab mayin jilo koʻrinadi.",
  },
};

function yarns(seed: number) {
  const uniform = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  };
  const bundles = Array.from({ length: 80 }, () => (uniform() - 0.5) * 0.8);
  return Array.from({ length: 800 }, (_, i) => ({
    offset: bundles[Math.floor(i / 10)] + 0.2 * Math.sqrt(-2 * Math.log(uniform())) * Math.cos(tau * uniform()),
    lustre: uniform() - 0.5,
  }));
}

export function drawTile(recipe: Recipe) {
  const baseColor = Buffer.alloc(size * size * 3);
  const normal = Buffer.alloc(baseColor.length);
  const roughness = Buffer.alloc(size * size);
  const palette = Object.fromEntries(Object.entries(recipe.baths).map(([bath, hex]) => [bath, rgb(hex)]));
  const threads = yarns(recipe.seed);
  const plain = recipe.weave === "adras";
  // Exactly 500 wefts in 40 cm, so the ribs also meet across the V seam.
  const picks = plain ? 500 : 504; // A multiple of eight closes the satin binding across the seam.
  const ribs = Array.from({ length: size }, (_, y) => Math.sin(tau * (y + 0.5) * picks / size));
  for (let x = 0; x < size; x++) {
    const u = (x + 0.5) * pixelCm;
    const threadIndex = Math.floor(u / 0.05);
    const thread = threads[threadIndex];
    const column = (Math.floor(u / 0.5) + 0.5) * 0.5;
    const mirrored = Math.min(column, widthCm - column);
    const warp = Math.sin(tau * u / 0.05);
    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) * pixelCm;
      const dye = recipe.motif(mirrored, wrap(v + thread.offset, widthCm));
      const color = palette[dye];
      const rib = ribs[y];
      // Cotton picks cross alternating warp ends. Satin breaks its long warp floats every eighth pick.
      const pick = Math.floor(v * picks / widthCm);
      const binding = plain ? (pick + threadIndex) % 2 === 0 : (pick + 3 * threadIndex) % 8 === 0;
      const grain = plain ? 0.019 * rib : 0.012 * thread.lustre + 0.004 * warp;
      const cotton = plain && binding && dye !== resist ? 0.012 * Math.max(0, rib) : 0;
      const px = y * size + x;
      for (let c = 0; c < 3; c++) {
        baseColor[3 * px + c] = Math.round(color[c] * (1 + grain) + cotton * (palette[resist][c] - color[c]));
      }
      const nx = (plain ? 0.024 : 0.009) * warp;
      const ny = (plain ? 0.14 : binding ? 0.012 : 0.003) * rib;
      normal[3 * px] = Math.round(127.5 * (1 + nx));
      normal[3 * px + 1] = Math.round(127.5 * (1 + ny));
      normal[3 * px + 2] = Math.round(127.5 * (1 + Math.sqrt(1 - nx * nx - ny * ny)));
      roughness[px] = Math.round(plain ? 237 + 10 * rib + (binding ? 2 : -2)
        : 236 + 5 * thread.lustre + (binding ? 2 : 0));
    }
  }
  return { baseColor, normal, roughness };
}

export async function writeTextileInputs(recipe: Recipe) {
  const path = join("assets-lab", recipe.id);
  await mkdir(path, { recursive: true });
  const files: Record<string, { filename: string; sha256: string }> = {};
  for (const [slot, bytes] of Object.entries(drawTile(recipe))) {
    const filename = slot + ".webp";
    const encoded = await sharp(bytes, { raw: { width: size, height: size, channels: slot === "roughness" ? 1 : 3 } })
      .webp({ lossless: true, effort: 4 }).toBuffer();
    await writeFile(join(path, filename), encoded);
    files[slot] = { filename, sha256: createHash("sha256").update(encoded).digest("hex") };
  }
  return files;
}

async function generate() {
  const sources: { id: string }[] = JSON.parse(await readFile(sourcePath, "utf8"));
  for (const recipe of textiles) {
    const { id, weave, name } = recipe;
    const files = await writeTextileInputs(recipe);
    const plain = weave === "adras";
    const entry = { id, kind: "fabric", name, category: "silk", description: descriptions[weave], tileSizeCm: widthCm,
      tintable: false, defaults: { color: "#FFFFFF", metalness: 0, roughness: plain ? 0.70 : 0.40,
        sheen: plain ? 0.30 : 0.15, sheenColor: "#F2EFE9", sheenRoughness: plain ? 0.50 : 0.30 },
      license: { license: "Original", title: name.en, author: "ATELIER 3D", sourceUrl, attribution: null, modifications: null },
      files };
    const index = sources.findIndex(s => s.id === id);
    if (index < 0) sources.push(entry);
    else sources[index] = entry;
    console.log("Generated", id);
  }
  await writeFile(sourcePath + ".tmp", JSON.stringify(sources, null, 2) + "\n");
  await rename(sourcePath + ".tmp", sourcePath);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  generate().catch(error => { console.error(error); process.exitCode = 1; });
}
