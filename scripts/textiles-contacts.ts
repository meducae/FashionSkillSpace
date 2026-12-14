// Render identity's proof sheets from the two real garment GLBs in assets-lab/textiles-workroom/.
import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { textiles } from "./textiles-ikat";

const output = ".sessions/shots/codex-assets/textiles";
const garments = ["chapan", "coat"] as const;
const widths = [1440, 390] as const;
const frame = (id: string, garment: string, width: number) => join(output, `${id}-${garment}-${width}.png`);

async function capture(id: string, garment: string, width: number) {
  const query = new URLSearchParams({ garment, fabric: id });
  const params = new URLSearchParams({ url: "http://127.0.0.1:3006/internal/library/textiles?" + query,
    out: frame(id, garment, width), width: String(width), height: width === 390 ? "844" : "900", wait: "ready" });
  const response = await fetch("http://127.0.0.1:3099/shot?" + params);
  const shot = await response.json();
  if (!response.ok || !shot.ok || shot.errors?.length || shot.console?.some((m: { type: string }) => m.type === "error"))
    throw new Error("Workroom capture failed: " + JSON.stringify(shot));
}

const label = (text: string, left: number, top: number): OverlayOptions => ({
  input: { text: { text: text.replaceAll("&", "&amp;"), font: "Helvetica 24", rgba: true } }, left, top,
});

async function sheet(id: string, name: string, chosen: readonly string[]) {
  // Each pixel in the 2048 tile and in the four viewport captures occupies one pixel in the sheet.
  const tile = join("public/library/materials", id, "baseColor.webp");
  const panels: OverlayOptions[] = [
    label(name + "   ·   40 × 40 cm   ·   2048 px   ·   100%", 24, 25),
    { input: tile, left: 24, top: 72 },
  ];
  for (const [i, garment] of chosen.entries()) {
    const top = 72 + i * 1032;
    for (const width of widths) {
      const left = width === 1440 ? 2100 : 3564;
      panels.push(label(`Workroom   ·   ${garment}   ·   ${width} px`, left, top - 47),
        { input: frame(id, garment, width), left, top });
    }
  }
  await sharp({ create: { width: 3978, height: 2144, channels: 3, background: "#f4f1eb" } })
    .composite(panels).png().toFile(join(output, id + "-contact.png"));
}

async function main() {
  const only = process.argv.find(arg => arg.startsWith("--garment="))?.slice(10);
  if (only && !garments.some(g => g === only)) throw new Error("Expected --garment=coat or --garment=chapan");
  const chosen = garments.filter(g => !only || g === only);
  await mkdir(output, { recursive: true });
  for (const garment of chosen) {
    await stat(join("assets-lab/textiles-workroom", garment + ".glb"));
    for (const { id } of textiles) for (const width of widths) await capture(id, garment, width);
    console.log("Rendered Workroom", garment, "at both viewport sizes");
  }
  for (const { id, name } of textiles) await sheet(id, name.en, chosen);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
