// End-to-end check of the garment builder (D-022) through the real UI, as a brand-new account (never a story persona):
// sign up → /create → choose the shirt → style the collar and body → save into a new project → the studio opens on
// that piece → its V1 holds exactly the styled state. Usage: node scripts/create-check.mjs <baseUrl> <outDir> [phone]
// BRIEF=<briefId> starts from /create?brief=<id> and checks the new project joined that brief.
import { chromium, devices } from "@playwright/test";
const [base, out, phone] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext(phone ? { ...devices["iPhone 15 Pro"] } : { viewport: { width: 1440, height: 900 } });
await ctx.addCookies([{ name: "ATELIER_LOCALE", value: "en", url: base }]);
const page = await ctx.newPage();
const t0 = Date.now();
const log = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s`, ...a);
const stamp = Date.now().toString(36);
const origin = { Origin: base };

const signup = await page.request.post(`${base}/api/auth/signup`, {
  headers: origin,
  data: { name: "Builder Check", handle: `bc${stamp}`, email: `bc${stamp}@example.test`, password: `Atelier-${stamp}-pw`, primaryRole: "designer" },
});
log("signup", signup.status());

const brief = process.env.BRIEF ?? "";
// A brief project is visible to the brief's house: never attach test projects to the shared demo story's briefs.
if (brief && /:3006\b/.test(base)) {
  console.error("BRIEF= writes a project onto a story brief: run it on your own server, not the shared :3006.");
  process.exit(2);
}
await page.goto(`${base}/create${brief ? `?brief=${encodeURIComponent(brief)}` : ""}`, { waitUntil: "domcontentloaded" });
const click = async (role, name) => {
  for (let i = 0; i < 20; i++) {
    try {
      await page.getByRole(role, typeof name === "string" ? { name, exact: true } : { name }).first().click({ timeout: 2000 });
      return;
    } catch {
      await page.waitForTimeout(500);
    }
  }
  await page.screenshot({ path: `${out}/create-failed${phone ? "-phone" : ""}.png` });
  const el = page.getByRole(role, typeof name === "string" ? { name, exact: true } : { name }).first();
  console.log("count", await page.getByRole(role, typeof name === "string" ? { name, exact: true } : { name }).count(), "box", JSON.stringify(await el.boundingBox().catch(() => null)));
  throw new Error(`cannot click ${role} "${name}"`);
};
await click("button", /Checked button-down shirt/);
// Before hydration a click on the server-rendered button does nothing: retry until stage 2 is current.
for (let i = 0; i < 20; i++) {
  await click("button", "Next: Style");
  if (await page.getByRole("button", { name: "Collar", exact: true }).first().isVisible({ timeout: 1500 }).catch(() => false)) break;
}
await click("button", "Collar");
await click("option", "Wool bouclé");
await click("option", "Teal");
await click("button", "Body");
await click("option", "Terracotta");
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/create-styled${phone ? "-phone" : ""}.png` });
log("styled");
await click("button", "Next: Save");
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/create-save${phone ? "-phone" : ""}.png` });
await page.getByLabel("Name", { exact: true }).fill(`Check shirt ${stamp}`);
await click("button", "Create the 3D piece");
await page.waitForURL(/\/atelier\//, { timeout: 60_000 });
log("studio opened", page.url().replace(base, ""));
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}/create-studio${phone ? "-phone" : ""}.png` });

const designId = page.url().split("/atelier/")[1];
const versions = await (await page.request.get(`${base}/api/designs/${designId}/versions`)).json();
const v1 = Array.isArray(versions) ? versions[0] : (versions.versions ?? [])[0];
const detail = await (await page.request.get(`${base}/api/versions/${v1.id}`)).json();
const parts = detail.state?.parts ?? {};
console.log("V1 parts:", JSON.stringify(parts));
console.log("V1 credits:", JSON.stringify(detail.credits));
const collar = Object.entries(parts).find(([id]) => id.includes("collar"))?.[1];
const body = Object.entries(parts).find(([id]) => id.includes("body"))?.[1];
const front = Object.entries(parts).find(([id]) => id.includes("front-panel"))?.[1];
const placket = Object.entries(parts).find(([id]) => id.includes("button-detail"))?.[1];
const linked = front?.color === "#a5533b" && placket?.color === "#a5533b";
const plain = body?.material === "cotton-poplin" && front?.material === "cotton-poplin";
console.log(`linked parts follow the body: ${linked} · plain poplin under the colour: ${plain}`);
let joined = true;
if (brief) {
  const projectId = page.url().split("/projects/")[1].split("/")[0];
  const res = await page.request.get(`${base}/api/projects/${projectId}`);
  const project = await res.json().catch(() => ({}));
  const pj = project.project ?? project;
  const joinedBrief = pj.brief?.id ?? pj.briefId;
  joined = joinedBrief === brief && pj.visibility === "brief";
  console.log(`project ${res.status()} brief=${joinedBrief} visibility=${pj.visibility} title=${JSON.stringify(pj.title)}`);
}
const ok = collar?.material === "wool-boucle" && collar?.color === "#4f8f8b" && body?.color === "#a5533b" && linked && plain && joined;
console.log(ok ? "PASS: V1 is exactly the styled garment" : "FAIL: V1 differs from what was styled");
await browser.close();
process.exit(ok ? 0 : 1);
