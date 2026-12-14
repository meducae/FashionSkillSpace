// Read-only check of the presentation on a server (D-021): signs in through /demo/step/start, then opens each
// requested slide. Mode "fresh" loads every slide in a new page; "walk" moves through slides with the keyboard,
// as a presenter does. Usage: node scripts/presentation-check.mjs <baseUrl> <outDir> [fresh|walk] [slides…]
import { chromium } from "@playwright/test";
const [base, out, mode = "fresh", ...want] = process.argv.slice(2);
const slides = want.length ? want.map(Number) : [1, 2, 3, 4, 5, 6, 7, 8];
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const errors = [];
const watch = (page) => {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url().slice(0, 160)}`); });
};
const first = await ctx.newPage();
watch(first);
await first.goto(`${base}/demo/step/start`, { waitUntil: "networkidle" });
console.log("landed:", first.url());
const report = async (page, n) => {
  await page.waitForTimeout(7000);
  await page.screenshot({ path: `${out}/${mode}-s${n}.png` });
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  console.log(`slide ${n}:`, /could not be displayed/.test(text) ? "3D FAILED" : "ok", "·", text.slice(0, 140));
};
if (mode === "walk") {
  await first.waitForTimeout(4000);
  for (let n = 1; n <= 8; n++) {
    if (n > 1) { await first.keyboard.press("ArrowRight"); await first.waitForTimeout(1200); }
    if (slides.includes(n)) await report(first, n);
  }
} else {
  for (const n of slides) {
    const page = await ctx.newPage();
    watch(page);
    await page.goto(`${base}/presentation#${n}`, { waitUntil: "networkidle" });
    await report(page, n);
    await page.close();
  }
}
console.log("errors:", errors.filter((e) => !/THREE\.Clock|preloaded using link preload/.test(e)).slice(0, 8));
await browser.close();
