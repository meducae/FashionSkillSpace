// Checks the public copy the way a judge's phone would reach it (D-021): through the tunnel's warning page, a demo
// sign-in, the studio, and ONE real AI review (spends one run of the public AI budget).
// Usage: node scripts/public-demo-check.mjs <publicUrl> [outDir]
import { chromium, devices } from "@playwright/test";
const [base, out = "deliverables"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// 1) Phone: landing through the tunnel's one-time warning.
const phone = await browser.newContext({ ...devices["iPhone 15 Pro"], locale: "uz-UZ" });
const p = await phone.newPage();
await p.goto(base, { waitUntil: "domcontentloaded" });
// The free tunnel's warning page is rendered by script: wait for its button, click it once (a cookie remembers it).
async function passWarning(page, who) {
  const button = page.getByRole("button", { name: /visit site/i });
  try {
    await button.click({ timeout: 15_000 });
    log(`${who}: tunnel warning page shown → Visit Site`);
  } catch {
    log(`${who}: no tunnel warning page`);
  }
}
await passWarning(p, "phone");
await p.waitForTimeout(4000);
log("phone landing:", await p.title());
await p.screenshot({ path: `${out}/public-phone-landing.png` });
await p.goto(`${base}/presentation#7`, { waitUntil: "networkidle" });
await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}/public-phone-presentation.png` });

// 2) Desktop: demo sign-in into the studio, one real AI review.
const desk = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await desk.addCookies([{ name: "ATELIER_LOCALE", value: "en", url: base }]);
const d = await desk.newPage();
d.on("response", (r) => { if (r.url().includes("/api/ai/runs") && r.request().method() === "POST") log("POST /api/ai/runs →", r.status()); });
await d.goto(base, { waitUntil: "domcontentloaded" });
await passWarning(d, "desktop");
await d.waitForTimeout(3000);
await d.goto(`${base}/demo/step/studio`, { waitUntil: "domcontentloaded" });
log("studio:", d.url().replace(base, ""));
try {
  await d.getByRole("button", { name: "Save version", exact: true }).waitFor({ timeout: 120_000 });
} catch (err) {
  await d.screenshot({ path: `${out}/public-studio-timeout.png` });
  log("studio did not become ready:", d.url().replace(base, ""), "·", (await d.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 300));
  throw err;
}
// Click until the tab is really selected: the first click can land before hydration wires the tabs.
for (let i = 0; i < 20; i++) {
  await d.getByRole("tab", { name: "AI" }).click();
  if ((await d.getByRole("tab", { name: "AI" }).getAttribute("aria-selected")) === "true") break;
  await d.waitForTimeout(1000);
}
const t0 = Date.now();
try {
  await d.getByRole("tabpanel", { name: "AI" }).getByRole("button", { name: /^Review V\d+$/ }).first().click({ timeout: 30_000 });
} catch (err) {
  await d.screenshot({ path: `${out}/public-ai-panel.png` });
  log("AI panel:", (await d.getByRole("tabpanel", { name: "AI" }).innerText().catch(() => "?")).replace(/\s+/g, " ").slice(0, 400));
  throw err;
}
await d.getByRole("tabpanel", { name: "AI" }).getByRole("button", { name: "Compare in 3D" }).first().waitFor({ timeout: 240_000 });
log(`AI review finished in ${Math.round((Date.now() - t0) / 1000)} s`);
await d.screenshot({ path: `${out}/public-ai-review.png` });
await browser.close();
