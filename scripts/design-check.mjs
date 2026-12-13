// "Create a design" end to end through the real UI: sign up → /create → Jacket → shape (hood, longer) → fabric on the
// whole garment (Denim · Indigo) → save into a new project → the studio opens on that piece → its V1 holds exactly the
// spec and the fabrics per region. Usage: node scripts/design-check.mjs <baseUrl> <outDir> [phone]
import { chromium, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [base, out, phone] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const tag = phone ? "-phone" : "";
const started = Date.now();
const log = (m) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(6)} s ${m}`);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext(phone ? devices["iPhone 15 Pro"] : { viewport: { width: 1440, height: 900 } });
await ctx.addCookies([{ name: "ATELIER_LOCALE", value: "en", url: base }]);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
const origin = { Origin: base };
const stamp = Date.now().toString(36);
const signup = await page.request.post(`${base}/api/auth/signup`, {
  headers: origin,
  data: { name: "Design Check", handle: `dc${stamp}`, email: `dc${stamp}@example.test`, password: `Atelier-${stamp}-pw`, primaryRole: "designer" },
});
log(`signup ${signup.status()}`);

await page.goto(`${base}/create`, { waitUntil: "domcontentloaded" });
const shot = (name) => page.screenshot({ path: `${out}/${name}${tag}.png` });
async function click(role, name, opts = {}) {
  for (let i = 0; i < 24; i++) {
    try {
      const target = page.getByRole(role, typeof name === "string" ? { name, exact: true } : { name }).first();
      // Phones: the sticky canvas covers the top of the page, so bring the control to the middle, as a person scrolls.
      if (phone) {
        // Into the visible band: below the sticky canvas, above the action bar (as a person scrolls before tapping).
        await target.evaluate((el) => {
          el.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
          const canvas = document.querySelector("main section.sticky");
          const below = canvas ? canvas.getBoundingClientRect().bottom : 0;
          window.scrollBy({ top: el.getBoundingClientRect().top - below - 24, behavior: "instant" });
        });
        await page.waitForTimeout(600);
        const box = await target.boundingBox();
        if (!box) throw new Error("no box");
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); // a real tap, where a person sees it
        return;
      }
      await target.click({ timeout: 2000, ...opts });
      return;
    } catch {
      await page.waitForTimeout(500);
    }
  }
  await shot("design-failed");
  throw new Error(`cannot click ${role} "${name}"`);
}

await click("button", /^Jacket/);
await page.waitForTimeout(2500);
await shot("design-1-type");
// Before hydration a click on the server-rendered button does nothing: retry until stage 2 shows.
for (let i = 0; i < 20; i++) {
  if (await page.getByRole("button", { name: "Next: Save", exact: true }).isVisible({ timeout: 500 }).catch(() => false)) break;
  await page.getByRole("button", { name: "Next: Design", exact: true }).click({ timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(800);
}
log("design stage");
// Shape: the neckline section → Hood; the body section → length stop "Thigh".
const text = async (t) => {
  for (let i = 0; i < 24; i++) {
    try {
      await page.getByText(t instanceof RegExp ? t : t, t instanceof RegExp ? {} : { exact: true }).first().click({ timeout: 2000 });
      return;
    } catch {
      await page.waitForTimeout(500);
    }
  }
  await shot("design-failed");
  throw new Error(`cannot click text "${t}"`);
};
await text("Collar and neckline");
await page.waitForTimeout(800);
await shot("design-2a-neckline");
await text("Hood");
await page.waitForTimeout(800);
await text("Body");
await click("button", "Thigh");
await page.waitForTimeout(2500);
await shot("design-2-shape");
log("shaped");
// Fabric: whole garment → Denim, Indigo.
await text("Fabric");
await click("button", "Whole garment");
await click("option", "Light indigo denim");
await click("option", "Indigo");
await page.waitForTimeout(2500);
await shot("design-3-fabric");
log("dressed");
await click("button", "Next: Save");
await page.getByLabel("Name", { exact: true }).fill(`Design check ${stamp}`);
await click("button", "Create 3D garment");
await page.waitForURL(/\/atelier\//, { timeout: 90_000 });
log(`studio ${page.url().replace(base, "")}`);
await page.waitForTimeout(7000);
await shot("design-4-studio");

const designId = page.url().split("/atelier/")[1];
const versions = await (await page.request.get(`${base}/api/designs/${designId}/versions`)).json();
const v1 = Array.isArray(versions) ? versions[0] : (versions.versions ?? [])[0];
const detail = await (await page.request.get(`${base}/api/versions/${v1.id}`)).json();
const state = detail.state ?? {};
const spec = state.garment ?? null;
const parts = Object.entries(state.parts ?? {});
console.log("V1 spec:", JSON.stringify(spec));
console.log("V1 parts:", JSON.stringify(state.parts));
const specOk = spec?.type === "jacket" && spec?.neckline === "hood" && spec?.body?.length >= 78;
const denim = parts.filter(([id, o]) => /-(body|sleeves|hood)$/.test(id) && o.material === "denim" && o.color === "#253455").length;
const ok = specOk && denim >= 3 && errors.length === 0;
console.log(`spec: ${specOk} · denim regions: ${denim} · page errors: ${errors.length}${errors.length ? " " + JSON.stringify(errors.slice(0, 3)) : ""}`);
console.log(ok ? "PASS: V1 is exactly the designed garment" : "FAIL");
await browser.close();
process.exit(ok ? 0 : 1);
