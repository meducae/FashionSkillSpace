// Phone captures for the final deck (slides 4–6), from the running product on a phone viewport (iPhone 15 Pro, 3×):
// the design builder with the chapan in adras, the phone studio on the created chapan, and the designer's portfolio.
// It WRITES (a chapan in the demonstration project): run it on a disposable copy, never on the live demo.
// Usage: node scripts/presentation-phone-shots.mjs <baseUrl> <outDir>   (labels in Uzbek, like the stage)
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium, devices } from "@playwright/test";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) {
  console.error("usage: node scripts/presentation-phone-shots.mjs <baseUrl> <outDir>");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });
const LOCALE = "uz";
const MSG = Object.fromEntries(
  readdirSync(`messages/${LOCALE}`).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), JSON.parse(readFileSync(`messages/${LOCALE}/${f}`, "utf8"))]),
);
const L = (ref, params = {}) => {
  const [ns, p] = ref.split(":");
  const text = p.split(".").reduce((o, k) => o?.[k], MSG[ns]);
  if (typeof text !== "string") throw new Error(`missing message ${ref}`);
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
};
const CATALOG = JSON.parse(readFileSync("public/library/catalog.json", "utf8"));
const fabricName = (id) => CATALOG.materials.find((m) => m.id === id).name[LOCALE];

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"] });
await ctx.addCookies([{ name: "ATELIER_LOCALE", value: LOCALE, url: base }]);
const page = await ctx.newPage();
const pause = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: path.join(outDir, `shot-${name}.png`) });

/** A real tap in the visible band below the sticky canvas (as a person scrolls, then taps). */
async function tap(locator) {
  const target = locator.first();
  await target.waitFor({ timeout: 30_000 });
  await target.evaluate((el) => {
    el.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
    const canvas = document.querySelector("main section.sticky");
    const below = canvas ? canvas.getBoundingClientRect().bottom : 0;
    window.scrollBy({ top: el.getBoundingClientRect().top - below - 24, behavior: "instant" });
  });
  await pause(500);
  const box = await target.boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await pause(600);
}
const byText = (text) => page.getByText(text, { exact: true });
const role = (r, name) => page.getByRole(r, { name, exact: true });

await page.goto(`${base}/demo/step/create`, { waitUntil: "domcontentloaded" });
await page.waitForURL(/\/create/, { timeout: 30_000 });
await pause(4000);
await tap(page.getByRole("button", { name: new RegExp(`^${L("garment:types.chapan")}`) }));
for (let i = 0; i < 10; i++) {
  if (await role("button", L("create:next", { step: L("create:design.steps.save") })).isVisible({ timeout: 600 }).catch(() => false)) break;
  await tap(role("button", L("create:next", { step: L("create:design.steps.design") })));
}
await tap(byText(L("garment:zones.neckline")));
await tap(byText(L("garment:necklines.stand")));
await tap(byText(L("garment:zones.body")));
await tap(role("button", L("garment:stops.length.knee")));
await tap(role("radio", L("create:design.fabric")));
await tap(role("button", L("create:design.whole")));
await tap(role("option", fabricName("adras-madder-saffron")));
await tap(role("button", L("garment:regions.trim")));
await tap(role("option", L("create:colours.teal")));
await pause(2500);
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await pause(800);
await shot("s4-phone");
console.log("builder captured");

await tap(role("button", L("create:next", { step: L("create:design.steps.save") })));
await tap(role("button", L("create:design.save.create")));
await page.waitForURL(/\/atelier\//, { timeout: 60_000 });
await pause(7000);
await shot("s5-phone");
console.log("studio captured");

await page.goto(`${base}/u/nilufar`, { waitUntil: "domcontentloaded" });
await pause(4000);
await shot("s6-phone");
console.log("portfolio captured");
await browser.close();
