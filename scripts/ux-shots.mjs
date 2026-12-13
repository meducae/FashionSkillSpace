// UX audit screenshots (internal QA, not presentation assets): signs in through a demo step, then captures pages at
// the given viewport. Usage: node scripts/ux-shots.mjs <baseUrl> <outDir> <width>x<height> <step|-> <path…>
import { chromium, devices } from "@playwright/test";
const [base, out, size, step, ...paths] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const mobile = width < 768;
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext(
  mobile ? { ...devices["iPhone 15 Pro"], viewport: { width, height } } : { viewport: { width, height } },
);
await ctx.addCookies([{ name: "ATELIER_LOCALE", value: "en", url: base }]);
const page = await ctx.newPage();
if (step !== "-") await page.goto(`${base}/demo/step/${step}`, { waitUntil: "domcontentloaded" });
for (const p of paths) {
  await page.goto(base + p, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(6000);
  const name = (p.replace(/[/?=#&]+/g, "_").replace(/^_|_$/g, "") || "home") + `-${width}`;
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(`${p} @${width}: overflow-x ${overflow}px`);
}
await browser.close();
