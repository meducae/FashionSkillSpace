// Phone check of the mobile studio (UX v3), as a brand-new account on its own piece (never story data):
// create a piece (API) → open it on an iPhone-sized screen → tap the garment → change a fabric → Save version →
// V2 exists with that fabric. Usage: node scripts/mobile-studio-check.mjs <baseUrl> <outDir>
import { chromium, devices } from "@playwright/test";
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"] });
await ctx.addCookies([{ name: "ATELIER_LOCALE", value: "en", url: base }]);
const page = await ctx.newPage();
const t0 = Date.now();
const log = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s`, ...a);
const stamp = Date.now().toString(36);
const h = { Origin: base };
const ok = async (r, what) => {
  if (!r.ok()) throw new Error(`${what}: ${r.status()} ${(await r.text()).slice(0, 200)}`);
  return r.json();
};

await ok(await page.request.post(`${base}/api/auth/signup`, { headers: h, data: { name: "Phone Check", handle: `pc${stamp}`, email: `pc${stamp}@example.test`, password: `Atelier-${stamp}-pw`, primaryRole: "designer" } }), "signup");
const lib = await ok(await page.request.get(`${base}/api/library`), "library");
const shirt = (lib.assets ?? lib).find?.((a) => a.libraryId === "shirt-classic") ?? (lib.garments ?? []).find((a) => a.libraryId === "shirt-classic");
const project = await ok(await page.request.post(`${base}/api/projects`, { headers: h, data: { title: `Phone check ${stamp}`, myRoles: ["designer"] } }), "project");
const design = await ok(
  await page.request.post(`${base}/api/projects/${project.id}/designs`, { headers: h, data: { title: "Phone shirt", category: "shirt", assetId: shirt.id } }),
  "design",
);
log("piece", design.id);

await page.goto(`${base}/projects/${project.id}/atelier/${design.id}`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(7000);
await page.screenshot({ path: `${out}/m1-open.png` });
const canvas = page.locator("canvas").first();
const box = await canvas.boundingBox();
await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.45); // the body
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/m2-part.png` });
log("tapped the garment");
const names = await page.locator('[role="option"], button').evaluateAll((els) =>
  els.map((e) => (e.getAttribute("aria-label") || e.textContent || "").trim()).filter((n) => /linen|herringbone|bouc/i.test(n)),
);
console.log("fabric controls:", JSON.stringify(names.slice(0, 8)));
const probe = await page.evaluate(() => {
  const heading = [...document.querySelectorAll("*")].find((e) => e.childElementCount === 0 && e.textContent?.trim() === "Fabric");
  const group = heading?.closest("section, fieldset, div[role], div")?.parentElement ?? null;
  const ctrls = group ? [...group.querySelectorAll("button, [role=option], [role=radio], input")] : [];
  return ctrls.slice(0, 6).map((e) => `${e.tagName.toLowerCase()}[role=${e.getAttribute("role")}] name="${e.getAttribute("aria-label") ?? ""}" text="${(e.textContent || "").trim().slice(0, 20)}" title="${e.getAttribute("title") ?? ""}"`);
});
console.log("fabric group:", JSON.stringify(probe, null, 0));
const fabric = page.getByRole("option", { name: "Crêpe satin", exact: true }).first();
await fabric.click({ timeout: 15_000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/m3-fabric.png` });
log("fabric changed");
await page.getByRole("button", { name: "Save version", exact: true }).click();
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/m4-save.png` });
await page.getByRole("button", { name: /^Save V\d+$/ }).click({ timeout: 15_000 });
await page.waitForTimeout(4000);
await page.screenshot({ path: `${out}/m5-saved.png` });
const versions = await ok(await page.request.get(`${base}/api/designs/${design.id}/versions`), "versions");
const list = Array.isArray(versions) ? versions : versions.versions;
const last = list[list.length - 1];
const detail = await ok(await page.request.get(`${base}/api/versions/${last.id}`), "version");
const linen = Object.values(detail.state.parts).some((p) => p.material === "crepe-satin");
console.log(`versions: ${list.length} · newest V${last.number} · crêpe satin applied: ${linen}`);
console.log(list.length >= 2 && linen ? "PASS: edited and saved on a phone" : "FAIL");
await browser.close();
process.exit(list.length >= 2 && linen ? 0 : 1);
