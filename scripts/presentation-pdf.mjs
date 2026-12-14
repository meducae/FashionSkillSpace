// Static PDF backup of the presentation (D-021). Signs in through /demo/step/start (so the slides show the flagship
// story), captures each slide at 1920×1080 @2x once its 3D and motion have settled, and assembles one landscape page
// per slide with Chrome's print engine (no extra dependency). Capture it from the demo's STARTING state: slide 5 then
// says "Prepared demo data", which stays true whenever the PDF is shown.
// Usage: node scripts/presentation-pdf.mjs <baseUrl> <out.pdf>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const [base, out = "deliverables/ATELIER-3D-presentation.pdf"] = process.argv.slice(2);
if (!base) {
  console.error("usage: node scripts/presentation-pdf.mjs <baseUrl> [out.pdf]");
  process.exit(2);
}
mkdirSync(path.dirname(out), { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`${base}/demo/step/start`, { waitUntil: "networkidle" });
const shots = [];
for (let n = 1; n <= 8; n++) {
  await page.goto(`${base}/presentation#${n}`, { waitUntil: "networkidle" });
  await page.reload({ waitUntil: "networkidle" }); // a fresh mount per slide: entrance motion completes, 3D loads alone
  await page.waitForTimeout(n === 1 || n === 4 ? 8000 : 2500);
  const buf = await page.screenshot({ type: "jpeg", quality: 90 });
  shots.push(`data:image/jpeg;base64,${buf.toString("base64")}`);
  console.log(`slide ${n} captured`);
}
const html = `<!doctype html><html><head><style>
  @page { size: 1920px 1080px; margin: 0 }
  html, body { margin: 0; background: #0b0c0e }
  img { display: block; width: 1920px; height: 1080px; page-break-after: always }
</style></head><body>${shots.map((s) => `<img src="${s}">`).join("")}</body></html>`;
const doc = await ctx.newPage();
await doc.setContent(html, { waitUntil: "load" });
const pdf = await doc.pdf({ width: "1920px", height: "1080px", printBackground: true, pageRanges: "1-8" });
writeFileSync(out, pdf);
console.log(`PDF: ${out} (${(pdf.length / 1024 / 1024).toFixed(1)} MB, 8 pages)`);
await browser.close();
