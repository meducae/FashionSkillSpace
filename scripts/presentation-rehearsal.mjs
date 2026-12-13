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

async function pickColour(part, swatch) {
  // A part in the Parts list, then a colour from the always-visible rail (the brief's palette leads it).
  await page.getByRole("grid", { name: L("workspace:parts.title") }).getByRole("row", { name: new RegExp(esc(L(`workspace:partNames.${part}`))) }).first().click();
  await pause(700);
  await page.getByRole("tabpanel", { name: L("workspace:tabs.inspector") }).getByRole("option", { name: swatch }).first().click();
  await pause(900);
}

try {
  await stage("slide 1 (signed in as the designer)", async () => {
    await page.goto(`${base}/demo/step/start`, { waitUntil: "networkidle" });
    await pause(5000);
  });
  for (const n of [2, 3, 4]) {
    await stage(`slide ${n}`, async () => {
      await page.keyboard.press("ArrowRight");
      await pause(n === 4 ? 5000 : 3000);
    });
  }
  demoStart = Date.now();
  await stage("0 · open the brief", async () => {
    await page.getByRole("link", { name: RX("presentation:s4.enter", {}, false) }).click();
    await page.waitForURL(/\/briefs\//, { timeout: 30_000 });
    await pause(2500);
  });
  await stage("1 · inspect the brief", async () => {
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, 700);
      await pause(1600);
    }
  });
  await stage("3 · the 3D studio", async () => {
    await railNext("studio").click();
    await page.waitForURL(/\/atelier\//, { timeout: 30_000 });
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).waitFor({ timeout: 60_000 });
    await pause(5000);
  });
  await stage("4 · AI review of V3 started (real run, runs while we work)", async () => {
    await page.getByRole("tab", { name: L("workspace:tabs.ai") }).click();
    await page.getByRole("tabpanel", { name: L("workspace:tabs.ai") }).getByRole("button", { name: L("ai:cd.composer.send", { number: 3 }) }).click({ timeout: 30_000 });
    await pause(1500);
  });
  await stage("4a · create a design from the brief (no 3D model)", async () => {
    await railNext("create").click();
    await page.waitForURL(/\/create/, { timeout: 30_000 });
    await pause(2500);
    await page.getByRole("button", { name: new RegExp(`^${esc(L("garment:types.chapan"))}`) }).first().click();
    await pause(1200);
    await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.design") }), exact: true }).click();
    await pause(1500);
  });
  await stage("4b · shape: body length → knee", async () => {
    await page.getByRole("button", { name: L("garment:stops.length.knee"), exact: true }).first().click();
    await pause(2500);
  });
  await stage("4c · fabric: adras on the whole garment, edge trim in the brief's Mosaic teal", async () => {
    await page.getByRole("radio", { name: L("create:design.fabric"), exact: true }).click();
    await pause(800);
    await page.getByRole("option", { name: fabricName("adras-madder-saffron"), exact: true }).click();
    await pause(2500);
    await page.getByRole("button", { name: L("garment:regions.trim"), exact: true }).click();
    await pause(600);
    await page.getByRole("option", { name: "Mosaic teal", exact: true }).first().click();
    await pause(2500);
  });
  await stage("4d · create the 3D garment → studio V1", async () => {
    await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.save") }), exact: true }).click();
    await pause(1200);
    await page.getByRole("button", { name: L("create:design.save.create"), exact: true }).click();
    await page.waitForURL(/\/atelier\//, { timeout: 60_000 });
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).waitFor({ timeout: 60_000 });
    await pause(5000);
  });
  await stage("4e · back to the overshirt for the AI result", async () => {
    await railNext("result").click();
    await page.waitForURL(/\/atelier\//, { timeout: 30_000 });
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).waitFor({ timeout: 60_000 });
    await pause(1500);
  });
  await stage("8 · AI review result for V3 (read before saving)", async () => {
    await page.getByRole("tab", { name: L("workspace:tabs.ai") }).click();
    // The review is done when its proposals are on screen (each can be compared in 3D); the disclaimer is static.
    await page.getByRole("tabpanel", { name: L("workspace:tabs.ai") }).getByRole("button", { name: L("ai:cd.suggestions.compare") }).first().waitFor({ timeout: 240_000 });
    await pause(4000);
  });
  await stage("5 · the collar note", async () => {
    await page.getByRole("tab", { name: RX("workspace:tabs.notes") }).click();
    await pause(2500);
    await page.getByRole("tab", { name: L("workspace:tabs.inspector") }).click();
    await pause(500);
  });
  await stage("6 · collar → Brick terracotta", () => pickColour("collar", "Brick terracotta"));
  await stage("7 · buttons → Mosaic teal", () => pickColour("buttons", "Mosaic teal"));
  let savedNumber = 0;
  await stage("9 · save V6 (the note is prefilled from the exact change list)", async () => {
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).click();
    const dialog = page.getByRole("dialog");
    await pause(1500);
    const save = dialog.getByRole("button", { name: RX("workspace:save.submit") });
    savedNumber = Number((await save.innerText()).match(/\d+/)?.[0] ?? 0);
    await save.click();
    await dialog.waitFor({ state: "hidden", timeout: 90_000 });
    await pause(1500);
  });
  await stage(`10 · compare V3 → V${savedNumber}`, async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: 3 }) }).click({ modifiers: ["Shift"] });
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: savedNumber }) }).click({ modifiers: ["Shift"] });
    await pause(800);
    // Newer builds confirm the pair with a Compare button; older ones compare at once.
    const compare = page.getByRole("button", { name: L("workspace:timeline.compare"), exact: true });
    if (await compare.isVisible({ timeout: 1500 }).catch(() => false)) await compare.click();
    await pause(4500);
  });
  await stage("11 · request sign-off", async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: L("workspace:actions.requestSignoff"), exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: L("workspace:signoff.submit"), exact: true }).click();
    await dialog.waitFor({ state: "hidden", timeout: 30_000 });
    await pause(1500);
  });
  await stage("12 · the art director's sign-off", async () => {
    await railNext("signoff").click();
    await page.waitForURL(/\/reviews\//, { timeout: 30_000 });
    await pause(3000);
    const scores = page.getByRole("radiogroup", { name: RX("review:decision.scoreFor") });
    const count = await scores.count();
    for (let i = 0; i < count; i++) {
      await scores.nth(i).getByRole("radio", { name: L("review:decision.scoreLabel", { score: i === 1 ? 5 : 4, max: 5 }) }).check({ force: true });
      await pause(400);
    }
    await page.getByRole("textbox", { name: L("review:decision.summary") }).fill(LOCALE === "uz" ? "Tonli yoqa boʻyin chizigʻini toʻgʻriladi. Tasdiqlandi." : "Tonal collar fixes the neck. Approved.");
    await pause(800);
    await page.getByRole("button", { name: L("review:decision.approve") }).click();
    await page.getByText(L("review:evidence.title")).first().waitFor({ timeout: 30_000 });
    await pause(3500);
  });
  await stage("13 · the designer's Folio", async () => {
    await railNext("folio").click();
    await page.waitForURL(/\/u\//, { timeout: 30_000 });
    await pause(2500);
    await page.mouse.wheel(0, 900);
    await pause(3000);
  });
  await stage("14 · the house's talent discovery", async () => {
    await railNext("talent").click();
    await page.waitForURL(/\/studio\/talent/, { timeout: 30_000 });
    await pause(4500);
  });
  await stage("15 · back to the presentation (slide 5)", async () => {
    await rail(RX("presentation:rail.back")).click();
    await page.waitForURL(/\/presentation/, { timeout: 30_000 });
    await pause(7000);
  });
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  console.log("slide 5:", text.includes(L("presentation:s5.live", { time: "" }).trim().split(" ·")[0]) ? "LIVE record shown" : "seed fallback shown", "·", text.slice(0, 220));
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
