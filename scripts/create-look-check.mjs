// Visual check of the builder: stepper and page width at 390, a bag in frame, fabric/colour names, the action bar.
// Usage: node scripts/create-look-check.mjs <baseUrl> <outDir>
import { chromium, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
for (const [label, opts] of [["390", devices["iPhone 15 Pro"]], ["1440", { viewport: { width: 1440, height: 900 } }]]) {
  const ctx = await browser.newContext(opts);
  await ctx.addCookies([{ name: "ATELIER_LOCALE", value: "en", url: base }]);
  const page = await ctx.newPage();
  await page.goto(`${base}/create`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(6000);
  const widths = async () => page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
  console.log(label, "stage 1 width", JSON.stringify(await widths()));
  await page.screenshot({ path: `${out}/${label}-1-garment.png` });
  for (let i = 0; i < 20; i++) {
    await page.getByRole("button", { name: "Next: Style", exact: true }).click();
    if (await page.getByRole("button", { name: "Body", exact: true }).isVisible({ timeout: 1500 }).catch(() => false)) break;
  }
  await page.getByRole("button", { name: "Body", exact: true }).click();
  await page.getByRole("option", { name: "Wool bouclé", exact: true }).click();
  await page.getByRole("option", { name: "Indigo", exact: true }).click();
  const bag = page.getByRole("button", { name: /^Add .*(bag|tote)/i }).first();
  await bag.scrollIntoViewIfNeeded();
  await bag.click();
  await page.waitForTimeout(3500);
  console.log(label, "stage 2 width", JSON.stringify(await widths()));
  console.log(label, "legends", JSON.stringify(await page.locator("legend").allInnerTexts()));
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${label}-2-style-bag.png` });
  await page.getByRole("button", { name: "Next: Save", exact: true }).click();
  await page.waitForTimeout(1500);
  console.log(label, "stage 3 scrollY", await page.evaluate(() => window.scrollY), "width", JSON.stringify(await widths()));
  await page.screenshot({ path: `${out}/${label}-3-save.png` });
  await ctx.close();
}
await browser.close();
