// A real rehearsal of the presentation's live demo (D-021, docs/product/presentation-script.md), recorded as video.
// Every step goes through the UI exactly as the presenter does it, in one window, and both AI runs are real. It
// WRITES to the target (a version, a sign-off, an approval), so run it on the live demo and then restore the
// starting state: scripts/lead-live-demo.sh reset.
// Usage: node scripts/presentation-rehearsal.mjs <baseUrl> [outDir=deliverables]
import { mkdirSync, readFileSync, readdirSync, renameSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const [base, outDir = "deliverables"] = process.argv.slice(2);
if (!base) {
  console.error("usage: node scripts/presentation-rehearsal.mjs <baseUrl> [outDir]");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

// Every label comes from the product's own messages, so the rehearsal clicks exactly what the presenter sees.
// The stage runs in Uzbek (/demo/step/start sets it); REHEARSAL_LOCALE=en|ru also works.
const LOCALE = process.env.REHEARSAL_LOCALE ?? "uz";
const MSG = Object.fromEntries(
  readdirSync(`messages/${LOCALE}`)
    .filter((f) => f.endsWith(".json"))
    .map((f) => [f.slice(0, -5), JSON.parse(readFileSync(`messages/${LOCALE}/${f}`, "utf8"))]),
);
/** "ns:dotted.path" → the message, with {params} filled in (plain placeholders only). */
function L(ref, params = {}) {
  const [ns, path] = ref.split(":");
  const text = path.split(".").reduce((o, k) => o?.[k], MSG[ns]);
  if (typeof text !== "string") throw new Error(`missing message ${ref} (${LOCALE})`);
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A message as a regex; unfilled {params} match anything. */
const RX = (ref, params = {}, anchor = true) =>
  new RegExp((anchor ? "^" : "") + esc(L(ref, params)).replace(/\\\{\w+\\\}/g, ".*"));
const step = (slug) => L(`presentation:demo.steps.${slug}.label`);
/** Library fabric names are catalog data, not messages. */
const CATALOG = JSON.parse(readFileSync("public/library/catalog.json", "utf8"));
const fabricName = (id) => CATALOG.materials.find((m) => m.id === id).name[LOCALE];
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const ctx = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: outDir, size: { width: 1920, height: 1080 } },
});
const page = await ctx.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("response", (r) => {
  if (r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.url()}`);
});

const t0 = Date.now();
let demoStart = 0;
const marks = [];
const at = () => ((Date.now() - (demoStart || t0)) / 1000).toFixed(1);
const mark = (label) => {
  marks.push({ label, t: Number(at()) });
  console.log(`${at().padStart(6)} s  ${label}`);
};
const pause = (ms) => page.waitForTimeout(ms);
const rail = (name) => page.getByRole("navigation", { name: L("presentation:rail.label") }).getByRole("link", { name });
const railNext = (slug) => rail(RX("presentation:rail.next", { step: step(slug) }));

// SKIP_AI=1: a dry run of the choreography without the two real AI steps (e.g. while the AI quota is out).
const SKIP_AI = process.env.SKIP_AI === "1";
async function stage(label, fn) {
  if (SKIP_AI && /AI review/.test(label)) {
    mark(`${label} — skipped (SKIP_AI)`);
    return;
  }
  try {
    await fn();
    mark(label);
  } catch (err) {
    const shot = path.join(outDir, `rehearsal-failed-${marks.length + 1}.png`);
    await page.screenshot({ path: shot }).catch(() => undefined);
    console.error(`FAILED at "${label}": ${err.message.split("\n")[0]} (screenshot ${shot})`);
    throw err;
  }
}

try {
  await stage("slide 1 (signed in as the designer)", async () => {
    await page.goto(`${base}/demo/step/start`, { waitUntil: "networkidle" });
    await pause(5000);
  });
  for (const n of [2, 3, 4]) {
    await stage(`slide ${n}`, async () => {
      await page.keyboard.press("ArrowRight");
      await pause(n === 4 ? 4000 : 3000);
    });
  }
  demoStart = Date.now();
  // Product screenshots for the deck: the presenter's demo rail is tooling, not product UI, so it is hidden for the shot
  // (a direct DOM toggle: no locator waiting on a busy WebGL page).
  const railVisibility = (v) =>
    page.evaluate(
      ([label, value]) => {
        const nav = document.querySelector(`nav[aria-label="${label}"]`);
        if (nav) nav.style.visibility = value;
      },
      [L("presentation:rail.label"), v],
    );
  const shot = async (name) => {
    await railVisibility("hidden");
    await page.screenshot({ path: path.join(outDir, `shot-${name}.png`) });
    await railVisibility("");
  };
  const tap = (role, name, opts = {}) => page.getByRole(role, { name, exact: true, ...opts }).first().click({ timeout: 30_000 });
  // ---- slide 4 · create a garment (45 s)
  await stage("4 · Create a design (from the deck)", async () => {
    await page.getByRole("link", { name: RX("presentation:s4.enter", {}, false) }).click();
    await page.waitForURL(/\/create/, { timeout: 30_000 });
    await pause(2500);
  });
  await stage("4a · Chapan → Design", async () => {
    await page.getByRole("button", { name: new RegExp(`^${esc(L("garment:types.chapan"))}`) }).first().click();
    await pause(1200);
    for (let i = 0; i < 10; i++) {
      if (await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.save") }), exact: true }).isVisible({ timeout: 600 }).catch(() => false)) break;
      await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.design") }), exact: true }).click().catch(() => undefined);
      await pause(700);
    }
  });
  await stage("4b · stand collar, knee length", async () => {
    await page.getByText(L("garment:zones.neckline"), { exact: true }).first().click();
    await pause(600);
    await page.getByText(L("garment:necklines.stand"), { exact: true }).first().click();
    await pause(1200);
    await page.getByText(L("garment:zones.body"), { exact: true }).first().click();
    await pause(600);
    await tap("button", L("garment:stops.length.knee"));
    await pause(2200);
    await shot("s4-desktop");
  });
  await stage("4c · adras on the whole garment, teal edge trim", async () => {
    await page.getByRole("radio", { name: L("create:design.fabric"), exact: true }).click();
    await pause(700);
    await tap("button", L("create:design.whole"));
    await pause(400);
    await tap("option", fabricName("adras-madder-saffron"));
    await pause(1800);
    await tap("button", L("garment:regions.trim"));
    await pause(500);
    await tap("option", L("create:colours.teal"));
    await pause(1800);
    await shot("s4-fabric");
  });
  await stage("4d · Create 3D garment → studio V1", async () => {
    await tap("button", L("create:next", { step: L("create:design.steps.save") }));
    await pause(1000);
    await tap("button", L("create:design.save.create"));
    await page.waitForURL(/\/atelier\//, { timeout: 60_000 });
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).waitFor({ timeout: 60_000 });
    await pause(3000);
  });
  await stage("4e · AI review of V1 started (real run)", async () => {
    await page.getByRole("tab", { name: L("workspace:tabs.ai") }).click();
    await page.getByRole("tabpanel", { name: L("workspace:tabs.ai") }).getByRole("button", { name: L("ai:cd.composer.send", { number: 1 }) }).click({ timeout: 30_000 });
    await pause(1200);
  });
  // ---- slide 5 · the collaborative workspace (40 s)
  await stage("5a · rotate the garment", async () => {
    const canvas = page.locator("canvas").first();
    const box = await canvas.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5, { steps: 24 });
      await page.mouse.up();
    }
    await pause(1500);
  });
  let savedNumber = 0;
  await stage("5b · edge trim → Atlas · Pomegranate (a textile change)", async () => {
    await page.getByRole("tab", { name: L("workspace:tabs.inspector") }).click();
    await page.getByRole("grid", { name: L("workspace:parts.title") }).getByRole("row", { name: new RegExp(`^${esc(L("garment:regions.trim"))}`) }).first().click();
    await pause(800);
    const inspector = page.getByRole("tabpanel", { name: L("workspace:tabs.inspector") });
    const atlas = inspector.getByRole("row", { name: new RegExp(`^${esc(fabricName("atlas-pomegranate"))}`) }).first();
    if (!(await atlas.isVisible({ timeout: 800 }).catch(() => false))) await inspector.getByRole("button", { name: RX("workspace:inspector.allFabrics") }).click();
    await atlas.click({ timeout: 30_000 });
    await pause(2000);
  });
  await stage("5c · AI review of V1: read the result (before saving)", async () => {
    await page.getByRole("tab", { name: L("workspace:tabs.ai") }).click();
    await page.getByRole("tabpanel", { name: L("workspace:tabs.ai") }).getByRole("button", { name: L("ai:cd.suggestions.compare") }).first().waitFor({ timeout: 240_000 });
    await pause(3500);
    await shot("s5-ai");
  });
  await stage("5d · Save V2 (note prefilled)", async () => {
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).click();
    const dialog = page.getByRole("dialog");
    await pause(1200);
    const save = dialog.getByRole("button", { name: RX("workspace:save.submit") });
    savedNumber = Number((await save.innerText()).match(/\d+/)?.[0] ?? 0);
    await save.click();
    await dialog.waitFor({ state: "hidden", timeout: 90_000 });
    await pause(1500);
  });
  await stage(`5e · compare V1 → V${savedNumber}`, async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: 1 }) }).click({ modifiers: ["Shift"] });
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: savedNumber }) }).click({ modifiers: ["Shift"] });
    await pause(800);
    const compare = page.getByRole("button", { name: L("workspace:timeline.compare"), exact: true });
    if (await compare.isVisible({ timeout: 1500 }).catch(() => false)) await compare.click();
    await pause(3500);
    await shot("s5-desktop");
  });
  // ---- slide 6 · from contribution to career (30 s)
  await stage(`6a · request review of V${savedNumber}`, async () => {
    await page.keyboard.press("Escape");
    await pause(800);
    await page.getByRole("button", { name: L("workspace:actions.requestSignoff"), exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: L("workspace:signoff.submit"), exact: true }).click();
    await dialog.waitFor({ state: "hidden", timeout: 30_000 });
    await pause(1500);
  });
  await stage("6b · the art director approves", async () => {
    await railNext("signoff").click();
    await page.waitForURL(/\/reviews\//, { timeout: 30_000 });
    await pause(2500);
    const scores = page.getByRole("radiogroup", { name: RX("review:decision.scoreFor") });
    const count = await scores.count();
    for (let i = 0; i < count; i++) await scores.nth(i).getByRole("radio", { name: L("review:decision.scoreLabel", { score: 5, max: 5 }) }).check({ force: true });
    const summary = {
      uz: "Adras va jiyak kolleksiya gʻoyasini aniq beradi. Tasdiqlandi.",
      ru: "Адрас и окантовка точно передают идею коллекции. Утверждено.",
      en: "Adras and trim carry the collection idea. Approved.",
    }[LOCALE];
    await page.getByRole("textbox", { name: L("review:decision.summary") }).fill(summary);
    await pause(800);
    await page.getByRole("button", { name: L("review:decision.approve") }).click();
    await page.getByText(L("review:evidence.title")).first().waitFor({ timeout: 30_000 });
    await pause(2500);
    await shot("s6-desktop");
  });
  await stage("6c · the designer's portfolio", async () => {
    await railNext("folio").click();
    await page.waitForURL(/\/u\//, { timeout: 30_000 });
    await pause(2500);
    await shot("s6-portfolio");
    await page.mouse.wheel(0, 700);
    await pause(2500);
  });
  await stage("7 · back to the presentation (slide 7)", async () => {
    await rail(RX("presentation:rail.back")).click();
    await page.waitForURL(/\/presentation/, { timeout: 30_000 });
    await pause(5000);
  });
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  console.log("back at:", page.url().replace(base, ""), "·", text.slice(0, 160));
} finally {
  const video = page.video();
  await ctx.close();
  if (video) {
    const target = path.join(outDir, "ATELIER-3D-demo-recording.webm");
    renameSync(await video.path(), target);
    console.log(`recording: ${target}`);
  }
  await browser.close();
  console.log("problems:", problems.length ? problems.slice(0, 8) : "none");
  console.log("demo path seconds:", marks.filter((m) => /^\d/.test(m.label)).map((m) => `${m.label.split(" ·")[0]}@${m.t}`).join(" "));
}
