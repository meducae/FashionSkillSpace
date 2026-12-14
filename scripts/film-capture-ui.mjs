#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film, D-film-2): fresh captures of the REAL product, stage by stage.
 *
 *   node scripts/film-capture-ui.mjs http://localhost:3014 create studio ai trim v2 compare request approve folio phone
 *
 * Runs against a DISPOSABLE copy of the live data (never :3000 or the shared :3006 story): it creates the chapan,
 * runs ONE real AI review, saves V2, requests and approves the review. Every click goes through the UI with the
 * product's own labels (messages/uz), like scripts/presentation-rehearsal.mjs.
 *
 * Capture: desktop 1440×900 CSS px at deviceScaleFactor 2 (2880×1800), phone 390×844 at 3, reduced motion on (the
 * product's own mode: state changes land at once, so every still is a settled real state). Stills are PNG; stop-motion
 * sequences (a drag in small real steps, one screenshot per step) are JPEG q92. The demo rail is presenter tooling,
 * not product UI, so it is switched off (its cookie cleared). Output: film/captures/ui/** + manifest.json.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const [base, ...stages] = process.argv.slice(2);
if (!base || !stages.length) {
  console.error("usage: node scripts/film-capture-ui.mjs <baseUrl> <stage...>");
  process.exit(2);
}
if (/:(3000|3006)\b/.test(base)) throw new Error("refusing to write to the live demo or the shared story; use the :3014 copy");

const OUT = "film/captures/ui";
const STATE_FILE = "film/captures/state.json";
mkdirSync(OUT, { recursive: true });
const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};
const saveState = () => writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
const MANIFEST = path.join(OUT, "manifest.json");
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};

const LOCALE = "uz";
const MSG = Object.fromEntries(
  readdirSync(`messages/${LOCALE}`).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), JSON.parse(readFileSync(`messages/${LOCALE}/${f}`, "utf8"))]),
);
function L(ref, params = {}) {
  const [ns, p] = ref.split(":");
  const text = p.split(".").reduce((o, k) => o?.[k], MSG[ns]);
  if (typeof text !== "string") throw new Error(`missing message ${ref}`);
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RX = (ref, params = {}, anchor = true) => new RegExp((anchor ? "^" : "") + esc(L(ref, params)).replace(/\\\{\w+\\\}/g, ".*"));
const CATALOG = JSON.parse(readFileSync("public/library/catalog.json", "utf8"));
const fabricName = (id) => CATALOG.materials.find((m) => m.id === id).name[LOCALE];

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const host = new URL(base).hostname;
async function newContext(kind) {
  const phone = kind === "phone";
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: phone ? 3 : 2,
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: "reduce",
    colorScheme: "dark",
  });
  await ctx.addCookies([{ name: "ATELIER_LOCALE", value: LOCALE, domain: host, path: "/" }]);
  return ctx;
}
const problems = [];
function watch(page) {
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.url()}`); });
}
/** Sign in as a demo persona through the product's own demo step, then switch the presenter rail off. */
async function demoStep(page, step) {
  await page.goto(`${base}/demo/step/${step}`, { waitUntil: "networkidle" });
  await page.context().addCookies([
    { name: "atelier_demo_path", value: "", domain: host, path: "/" },
    { name: "atelier_demo_step", value: "", domain: host, path: "/" },
  ]);
  // The landing page was rendered with the rail; render it again without.
  await page.reload({ waitUntil: "networkidle" });
}
const pause = (page, ms) => page.waitForTimeout(ms);
async function settle(page, ms = 900) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await pause(page, ms);
}
async function shot(page, name, note = "") {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file });
  manifest[name] = { file, url: page.url().replace(base, ""), note, at: new Date().toISOString() };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  console.log(`  shot ${name}`);
}
/** Stop-motion: `frames` real steps, one JPEG per step after it settles. */
async function sequence(page, name, frames, step, waitMs = 260, note = "") {
  const dir = path.join(OUT, name);
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < frames; i++) {
    await step(i);
    await pause(page, waitMs);
    await page.screenshot({ path: path.join(dir, `${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 92 });
  }
  manifest[name] = { dir, frames, url: page.url().replace(base, ""), note, at: new Date().toISOString() };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  console.log(`  sequence ${name} (${frames})`);
}
const tap = (page, role, name, opts = {}) => page.getByRole(role, { name, exact: true, ...opts }).first().click({ timeout: 30_000 });

/* ------------------------------------------------------------------ stages */

const STAGES = {
  /** Create menu (3 ways) → type picker (7 types) → chapan → stand collar, knee → adras + teal trim → Create 3D garment. */
  async create(page) {
    await demoStep(page, "create");
    state.createUrl = page.url().replace(base, "");
    saveState();
    // The Create menu lives in the header of the app pages (the builder is full screen), so open it on /discover.
    await page.goto(`${base}/discover`, { waitUntil: "networkidle" });
    await settle(page);
    await page.getByRole("button", { name: L("shell:create.label"), exact: true }).first().click();
    await settle(page, 700);
    await shot(page, "a01-create-menu", "header Create menu: the ways to start");
    await page.keyboard.press("Escape");
    await page.goto(`${base}${state.createUrl}`, { waitUntil: "networkidle" });
    await settle(page, 1500);
    await shot(page, "a02-types", "type picker: the seven parametric types + templates");
    const chapan = page.getByRole("button", { name: new RegExp(`^${esc(L("garment:types.chapan"))}`) }).first();
    await chapan.hover();
    await pause(page, 500);
    await shot(page, "a03-types-hover-chapan");
    await chapan.click();
    await settle(page, 1500);
    await shot(page, "a04-chapan-picked");
    for (let i = 0; i < 10; i++) {
      if (await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.save") }), exact: true }).isVisible({ timeout: 600 }).catch(() => false)) break;
      await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.design") }), exact: true }).click().catch(() => undefined);
      await pause(page, 700);
    }
    await settle(page, 2500);
    await shot(page, "b01-shape-default", "Design step, Shape, chapan preset (collarless, 115 cm)");
    // The flats in the builder's own stage (Front · Back).
    for (const [label, name] of [["Old", "b02-flat-front-default"], ["Orqa", "b03-flat-back-default"], ["3D", null]]) {
      await page.getByRole("radio", { name: label, exact: true }).first().click().catch(() => undefined);
      await settle(page, 1200);
      if (name) await shot(page, name);
    }
    await page.getByText(L("garment:zones.neckline"), { exact: true }).first().click();
    await settle(page, 900);
    await shot(page, "b04-neckline-options", "Collar and neckline zone: option tiles");
    await page.getByText(L("garment:necklines.stand"), { exact: true }).first().click();
    await settle(page, 1800);
    await shot(page, "b05-neckline-stand", "stand collar applied (3D)");
    await page.getByRole("radio", { name: "Old", exact: true }).first().click().catch(() => undefined);
    await settle(page, 1200);
    await shot(page, "b06-flat-front-stand");
    await page.getByRole("radio", { name: "3D", exact: true }).first().click().catch(() => undefined);
    await page.getByText(L("garment:zones.body"), { exact: true }).first().click();
    await settle(page, 900);
    await shot(page, "b07-body-options", "Silhouette zone: length with named stops");
    await tap(page, "button", L("garment:stops.length.knee"));
    await settle(page, 2000);
    await shot(page, "b08-length-knee", "knee length applied (3D)");
    await page.getByRole("radio", { name: "Old", exact: true }).first().click().catch(() => undefined);
    await settle(page, 1200);
    await shot(page, "b09-flat-front-knee");
    await page.getByRole("radio", { name: "3D", exact: true }).first().click().catch(() => undefined);
    await settle(page, 1200);
    await page.getByRole("radio", { name: L("create:design.fabric"), exact: true }).click();
    await settle(page, 900);
    await tap(page, "button", L("create:design.whole"));
    await settle(page, 700);
    await shot(page, "c01-fabric-whole", "Fabric, whole garment: the library");
    await tap(page, "option", fabricName("adras-madder-saffron"));
    await settle(page, 2200);
    await shot(page, "c02-fabric-adras", "Adras · Madder & saffron on the whole garment");
    await tap(page, "button", L("garment:regions.trim"));
    await settle(page, 700);
    await shot(page, "c03-trim-selected", "edge trim (Jiyak) selected");
    await tap(page, "option", L("create:colours.teal"));
    await settle(page, 2000);
    await shot(page, "c04-trim-teal", "teal trim");
    await page.getByRole("radio", { name: "Old", exact: true }).first().click().catch(() => undefined);
    await settle(page, 1500);
    await shot(page, "c05-flat-front-dressed", "the dressed flat (front)");
    await page.getByRole("radio", { name: "3D", exact: true }).first().click().catch(() => undefined);
    await settle(page, 1200);
    await tap(page, "button", L("create:next", { step: L("create:design.steps.save") }));
    await settle(page, 1500);
    await shot(page, "d01-save-step", "Save step: Create 3D garment + the honesty line");
    const create = page.getByRole("button", { name: L("create:design.save.create"), exact: true });
    await create.hover();
    await pause(page, 300);
    await shot(page, "d02-create-hover");
    const t0 = Date.now();
    await create.click();
    await page.waitForURL(/\/atelier\//, { timeout: 90_000 });
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).waitFor({ timeout: 90_000 });
    state.createToStudioMs = Date.now() - t0;
    state.studioUrl = page.url().replace(base, "");
    saveState();
    await settle(page, 3500);
    await shot(page, "e01-studio-v1", `studio V1 after Create 3D garment (${state.createToStudioMs} ms to the studio)`);
  },

  /**
   * The SECOND and last real AI run (guarded): a garment proposed from one line of text, previewed, kept, and created
   * as a real piece in the same collection (it becomes the lineup's oversized jacket).
   */
  async proposal(page) {
    if (state.aiProposalDone) throw new Error("the AI proposal run is already recorded; not spending another");
    await demoStep(page, "create");
    await settle(page, 1500);
    const field = page.getByRole("textbox", { name: L("ai:proposal.label") }).first();
    await field.click();
    const text = "Tik yoqali oversayz kurtka: toʻq denim, koketka va yon boʻlaklari adrasdan, yenglarida chiziq";
    state.aiProposalPrompt = text;
    saveState();
    await sequence(page, "m01-proposal-typing", text.length + 1, async (i) => { if (i > 0) await page.keyboard.type(text[i - 1]); }, 60, "the description typed into the real field");
    const submit = page.getByRole("button", { name: L("ai:proposal.submit"), exact: true }).first();
    await submit.hover();
    await shot(page, "m02-proposal-submit-hover");
    const t0 = Date.now();
    await submit.click();
    await pause(page, 1500);
    await shot(page, "m03-proposal-running", "the run in progress");
    const preview = page.getByRole("button", { name: L("ai:proposal.preview"), exact: true }).first();
    await preview.waitFor({ timeout: 300_000 });
    state.aiProposalDone = true;
    state.aiProposalMs = Date.now() - t0;
    saveState();
    await settle(page, 1500);
    await shot(page, "m04-proposal-result", `the proposal (${Math.round(state.aiProposalMs / 1000)} s wall clock)`);
    state.aiProposalText = (await page.getByRole("region", { name: L("ai:proposal.label") }).first().innerText().catch(() => "")).slice(0, 3000);
    saveState();
    await preview.click();
    await settle(page, 3000);
    await shot(page, "m05-proposal-preview", "previewed in the builder (3D)");
    await page.getByRole("button", { name: L("ai:proposal.keep"), exact: true }).first().click();
    await settle(page, 2500);
    await shot(page, "m06-proposal-kept");
    for (let i = 0; i < 10; i++) {
      if (await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.save") }), exact: true }).isVisible({ timeout: 600 }).catch(() => false)) break;
      await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.design") }), exact: true }).click().catch(() => undefined);
      await pause(page, 700);
    }
    await settle(page, 2500);
    await shot(page, "m07-proposal-design-step");
    await page.getByRole("radio", { name: L("create:design.fabric"), exact: true }).click().catch(() => undefined);
    await settle(page, 1500);
    await shot(page, "m08-proposal-fabric");
    await tap(page, "button", L("create:next", { step: L("create:design.steps.save") }));
    await settle(page, 1500);
    await tap(page, "button", L("create:design.save.create"));
    await page.waitForURL(/\/atelier\//, { timeout: 90_000 });
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).waitFor({ timeout: 90_000 });
    state.jacketStudioUrl = page.url().replace(base, "");
    saveState();
    await settle(page, 3500);
    await shot(page, "m09-jacket-studio", "the AI-proposed jacket as a real piece, V1");
  },

  /** The builder's fabric rail scrolled to the adras swatch, before and after the click (nothing is saved). */
  async rail(page) {
    await demoStep(page, "create");
    await settle(page, 1200);
    await page.getByRole("button", { name: new RegExp(`^${esc(L("garment:types.chapan"))}`) }).first().click();
    await settle(page, 1200);
    for (let i = 0; i < 10; i++) {
      if (await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.save") }), exact: true }).isVisible({ timeout: 600 }).catch(() => false)) break;
      await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.design") }), exact: true }).click().catch(() => undefined);
      await pause(page, 700);
    }
    await settle(page, 1500);
    await page.getByText(L("garment:zones.neckline"), { exact: true }).first().click();
    await page.getByText(L("garment:necklines.stand"), { exact: true }).first().click();
    await page.getByText(L("garment:zones.body"), { exact: true }).first().click();
    await tap(page, "button", L("garment:stops.length.knee"));
    await settle(page, 1500);
    await page.getByRole("radio", { name: L("create:design.fabric"), exact: true }).click();
    await settle(page, 800);
    await tap(page, "button", L("create:design.whole"));
    await settle(page, 600);
    const adras = page.getByRole("option", { name: fabricName("adras-madder-saffron"), exact: true }).first();
    await adras.evaluate((el) => el.scrollIntoView({ inline: "center", block: "nearest" }));
    await settle(page, 900);
    await adras.hover();
    await pause(page, 400);
    await shot(page, "c06-rail-adras-hover", "fabric rail at the adras swatch, under the pointer");
    await adras.click();
    await settle(page, 2200);
    await shot(page, "c07-rail-adras-selected", "adras selected on the whole garment");
  },

  /** Three more pieces through the same builder (no AI): the collection the finale shows. */
  async collection(page) {
    const pieces = [
      { key: "hoodie", type: "hoodie", shape: [["panels", "garment:panels.sleeveStripe"]],
        fabric: [["whole", { fabric: "jersey-knit", colour: "ochre" }], ["sleeve-stripes", { fabric: "atlas-khan-festive" }]] },
      { key: "coat", type: "coat", shape: [],
        fabric: [["whole", { fabric: "wool-coating", colour: "sand" }]] },
      { key: "vest", type: "vest", shape: [["neckline", "garment:necklines.stand"], ["panels", "garment:panels.edgeTrim"]],
        fabric: [["whole", { fabric: "adras-indigo-night" }], ["trim", { fabric: "atlas-khan-festive" }]] },
    ];
    state.pieces ??= {};
    for (const p of pieces) {
      if (state.pieces[p.key]) { console.log(`  ${p.key} exists`); continue; }
      await demoStep(page, "create");
      await settle(page, 1200);
      await page.getByRole("button", { name: new RegExp(`^${esc(L(`garment:types.${p.type}`))}`) }).first().click();
      await settle(page, 1200);
      for (let i = 0; i < 10; i++) {
        if (await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.save") }), exact: true }).isVisible({ timeout: 600 }).catch(() => false)) break;
        await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.design") }), exact: true }).click().catch(() => undefined);
        await pause(page, 700);
      }
      await settle(page, 1500);
      for (const [zone, option] of p.shape) {
        await page.getByText(L(`garment:zones.${zone}`), { exact: true }).first().click();
        await settle(page, 700);
        await page.getByText(L(option), { exact: true }).first().click();
        await settle(page, 1500);
      }
      await page.getByRole("radio", { name: L("create:design.fabric"), exact: true }).click();
      await settle(page, 800);
      for (const [region, look] of p.fabric) {
        await tap(page, "button", region === "whole" ? L("create:design.whole") : L(`garment:regions.${region}`));
        await settle(page, 600);
        if (look.fabric) { await tap(page, "option", fabricName(look.fabric)); await settle(page, 1500); }
        if (look.colour) { await tap(page, "option", L(`create:colours.${look.colour}`)); await settle(page, 1500); }
      }
      await page.getByRole("radio", { name: "3D", exact: true }).first().click().catch(() => undefined);
      await settle(page, 1500);
      await shot(page, `n-${p.key}-builder`, `${p.type} dressed in the builder`);
      await tap(page, "button", L("create:next", { step: L("create:design.steps.save") }));
      await settle(page, 1200);
      await tap(page, "button", L("create:design.save.create"));
      await page.waitForURL(/\/atelier\//, { timeout: 90_000 });
      await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).waitFor({ timeout: 90_000 });
      state.pieces[p.key] = page.url().replace(base, "");
      saveState();
      await settle(page, 3000);
      await shot(page, `n-${p.key}-studio`, `${p.type} V1 in the studio`);
    }
  },

  /** The studio on V1: the parts list and a real orbit (small drag steps). */
  async studio(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await shot(page, "e02-studio-v1");
    await page.getByRole("tab", { name: L("workspace:tabs.parts") }).first().click().catch(() => undefined);
    await settle(page, 800);
    await shot(page, "e03-parts");
    const canvas = page.locator("canvas").first();
    const box = await canvas.boundingBox();
    if (!box) throw new Error("no canvas");
    const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.55;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await sequence(page, "e04-orbit", 120, async (i) => { await page.mouse.move(cx + (i + 1) * 4, cy); }, 220, "real drag orbit, 4 px per step");
    await page.mouse.up();
    await settle(page, 800);
    await shot(page, "e05-after-orbit");
  },

  /** ONE real Creative Director run on V1 (guarded): what it receives, the result, the proposal previewed in 3D. */
  async ai(page) {
    if (state.aiDone) throw new Error("the real AI run is already recorded; not spending another (state.aiDone)");
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await page.getByRole("tab", { name: L("workspace:tabs.ai") }).first().click();
    await settle(page, 1200);
    await shot(page, "f01-ai-composer", "AI tab before the run: the composer names what the AI receives");
    const send = page.getByRole("tabpanel", { name: L("workspace:tabs.ai") }).getByRole("button", { name: L("ai:cd.composer.send", { number: 1 }) });
    await send.hover();
    await pause(page, 300);
    await shot(page, "f02-ai-send-hover");
    const t0 = Date.now();
    await send.click({ timeout: 30_000 });
    state.aiStartedAt = new Date().toISOString();
    saveState();
    await pause(page, 1500);
    await shot(page, "f03-ai-running", "the run in progress (real state)");
    const compare = page.getByRole("tabpanel", { name: L("workspace:tabs.ai") }).getByRole("button", { name: L("ai:cd.suggestions.compare") }).first();
    await compare.waitFor({ timeout: 300_000 });
    state.aiDone = true;
    state.aiMs = Date.now() - t0;
    saveState();
    await settle(page, 2500);
    await shot(page, "f04-ai-result", `the result (${Math.round(state.aiMs / 1000)} s wall clock)`);
    const panel = page.getByRole("tabpanel", { name: L("workspace:tabs.ai") });
    state.aiText = (await panel.innerText()).slice(0, 4000);
    saveState();
    await compare.click();
    await settle(page, 2500);
    await shot(page, "f05-ai-compare-3d", "the proposal previewed on the garment (not applied)");
    await compare.click().catch(() => undefined);
    await settle(page, 1500);
    await panel.evaluate((el) => el.scrollBy(0, 400)).catch(() => undefined);
    await settle(page, 800);
    await shot(page, "f06-ai-result-more");
  },

  /** The designer's own change after reading the AI: edge trim → Atlas · Pomegranate. */
  async trim(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await page.getByRole("tab", { name: L("workspace:tabs.inspector") }).first().click();
    await settle(page, 800);
    await page.getByRole("grid", { name: L("workspace:parts.title") }).getByRole("row", { name: new RegExp(`^${esc(L("garment:regions.trim"))}`) }).first().click();
    await settle(page, 1200);
    await shot(page, "g01-trim-selected", "Jiyak selected: outline on the garment + inspector");
    const inspector = page.getByRole("tabpanel", { name: L("workspace:tabs.inspector") });
    const atlas = inspector.getByRole("row", { name: new RegExp(`^${esc(fabricName("atlas-pomegranate"))}`) }).first();
    if (!(await atlas.isVisible({ timeout: 800 }).catch(() => false))) await inspector.getByRole("button", { name: RX("workspace:inspector.allFabrics") }).click();
    await settle(page, 1000);
    await atlas.scrollIntoViewIfNeeded().catch(() => undefined);
    await atlas.hover();
    await pause(page, 400);
    await shot(page, "g02-fabric-list", "all fabrics, Atlas · Pomegranate under the pointer");
    await atlas.click({ timeout: 30_000 });
    await settle(page, 2500);
    await shot(page, "g03-trim-atlas", "trim in Atlas · Pomegranate (unsaved)");
  },

  /** Save V2: the note is prefilled from the change list. */
  async v2(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await page.getByRole("button", { name: L("workspace:actions.saveVersion"), exact: true }).click();
    const dialog = page.getByRole("dialog");
    await settle(page, 1200);
    await shot(page, "h01-save-dialog", "Save V2 dialog, note prefilled from the changes");
    const save = dialog.getByRole("button", { name: RX("workspace:save.submit") });
    state.v2 = Number((await save.innerText()).match(/\d+/)?.[0] ?? 2);
    await save.click();
    await dialog.waitFor({ state: "hidden", timeout: 90_000 });
    saveState();
    await settle(page, 2500);
    await shot(page, "h02-saved-v2", "timeline with V1 and V2");
  },

  /** Compare V1 → V2 in the studio, and drag the split across the change (real steps). */
  async compare(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await page.getByRole("button", { name: L("workspace:timeline.compareStart"), exact: true }).click();
    await settle(page, 600);
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: 1 }) }).first().click();
    await pause(page, 400);
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: state.v2 ?? 2 }) }).first().click();
    await settle(page, 700);
    await shot(page, "i01-compare-picked", "two versions picked");
    await page.getByRole("button", { name: L("workspace:timeline.compare"), exact: true }).click();
    await settle(page, 3500);
    await shot(page, "i02-compare", "compare V1 → V2");
    const split = page.getByRole("slider", { name: L("workspace:compare.splitLabel") });
    await split.focus();
    for (let i = 0; i < 25; i++) await page.keyboard.press("ArrowLeft");
    await settle(page, 1200);
    await sequence(page, "i03-split-sweep", 49, async (i) => { if (i > 0) await page.keyboard.press("ArrowRight"); }, 180, "split from V1 to V2, 2 % per step");
    for (let i = 0; i < 24; i++) await page.keyboard.press("ArrowLeft");
    await settle(page, 1000);
    await shot(page, "i04-compare-centre");
  },

  /**
   * Re-shoots for smoothness (no writes): the compare split dragged by the pointer in small real steps, and a clean
   * orbit of V1 (the drag starts in empty space, so no part is hovered and the engine draws no hover outline).
   */
  async split(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await page.getByRole("button", { name: L("workspace:timeline.compareStart"), exact: true }).click();
    await settle(page, 600);
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: 1 }) }).first().click();
    await pause(page, 400);
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: state.v2 ?? 2 }) }).first().click();
    await settle(page, 700);
    await page.getByRole("button", { name: L("workspace:timeline.compare"), exact: true }).click();
    await settle(page, 3500);
    const handle = page.getByRole("slider", { name: L("workspace:compare.splitLabel") });
    const box = await handle.boundingBox();
    if (!box) throw new Error("no split handle");
    const y = box.y + box.height * 0.5;
    const from = 905, to = 470; // CSS px: right of the garment → left of it (V2 sweeps over V1)
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(from, y, { steps: 8 });
    await settle(page, 600);
    await sequence(page, "i05-split-drag", 146, async (i) => { await page.mouse.move(from - (i * (from - to)) / 145, y); }, 90, "split dragged by the pointer, 3 px per step");
    await page.mouse.up();
  },

  async orbitv1(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await page.getByRole("button", { name: RX("workspace:timeline.cardLabel", { number: 1 }) }).first().click();
    await settle(page, 3500);
    await shot(page, "e06-studio-open-v1", "V1 opened from the timeline");
  },

  /** Request review from the art director (Akmal). */
  async request(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4000);
    await page.getByRole("button", { name: L("workspace:actions.requestSignoff"), exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await settle(page, 2000);
    await shot(page, "j01-request-dialog", "request review: reviewers who can approve");
    await dialog.getByRole("button", { name: L("workspace:signoff.submit"), exact: true }).click();
    await dialog.waitFor({ state: "hidden", timeout: 30_000 });
    await settle(page, 2000);
    await shot(page, "j02-requested");
  },

  /** The art director's review page: the decision, then the recorded evidence. */
  async approve(page) {
    await demoStep(page, "signoff");
    await page.waitForURL(/\/reviews\//, { timeout: 30_000 });
    state.reviewUrl = page.url().replace(base, "");
    saveState();
    await settle(page, 3500);
    await shot(page, "k01-review", "Akmal's review page: V1 → V2");
    const scores = page.getByRole("radiogroup", { name: RX("review:decision.scoreFor") });
    const count = await scores.count();
    for (let i = 0; i < count; i++) await scores.nth(i).getByRole("radio", { name: L("review:decision.scoreLabel", { score: 5, max: 5 }) }).check({ force: true });
    await page.getByRole("textbox", { name: L("review:decision.summary") }).fill("Adras va jiyak kolleksiya gʻoyasini aniq beradi. Tasdiqlandi.");
    await settle(page, 800);
    await shot(page, "k02-decision", "scores + summary written");
    const approve = page.getByRole("button", { name: L("review:decision.approve") });
    await approve.scrollIntoViewIfNeeded();
    await approve.hover();
    await pause(page, 300);
    await shot(page, "k03-approve-hover");
    await approve.click();
    await page.getByText(L("review:evidence.title")).first().waitFor({ timeout: 30_000 });
    await settle(page, 2500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle(page, 800);
    await shot(page, "k04-approved", "approved: recorded evidence for the authors");
  },

  /** The approved review again, as the art director, without the presenter rail. */
  async approved(page) {
    await demoStep(page, "signoff");
    await page.goto(`${base}${state.reviewUrl}`, { waitUntil: "networkidle" });
    await settle(page, 3500);
    await shot(page, "k05-approved-clean", "approved review page: V1 → V2 + recorded evidence");
    const panel = page.getByText(L("review:evidence.title")).first();
    await panel.scrollIntoViewIfNeeded().catch(() => undefined);
    await settle(page, 800);
    await shot(page, "k06-evidence-panel");
  },

  /** The designer's portfolio: the new verified item quoting the approval. */
  async folio(page) {
    await demoStep(page, "folio");
    await page.waitForURL(/\/u\//, { timeout: 30_000 });
    await settle(page, 3000);
    await shot(page, "l01-folio-top", "Nilufar's portfolio");
    await sequence(page, "l02-folio-scroll", 90, async (i) => { if (i > 0) await page.mouse.wheel(0, 18); }, 120, "real scroll, 18 px per step");
    await settle(page, 1200);
    const evidence = page.getByText("Adras va jiyak kolleksiya gʻoyasini aniq beradi").first();
    if (await evidence.isVisible({ timeout: 3000 }).catch(() => false)) {
      await evidence.scrollIntoViewIfNeeded();
      await settle(page, 1200);
      await shot(page, "l03-folio-evidence", "the newest verified item quoting the approval");
    } else console.log("  (approval quote not visible on the portfolio page)");
  },
};

/** Phone stages run in their own 390 px context (touch, @3×). */
const PHONE_STAGES = {
  /** The phone portfolio scroll in fine steps (4 px), so it plays smoothly at 60 fps. */
  async phonescroll(page) {
    // signed in as the designer (as in the other phone shots); the page itself scrolls (wheel events over the 3D
    // viewer would zoom it instead)
    await demoStep(page, "create");
    await page.goto(`${base}/u/nilufar`, { waitUntil: "networkidle" });
    await settle(page, 3000);
    await sequence(page, "p09-phone-folio-scroll", 240, async (i) => { if (i > 0) await page.evaluate(() => window.scrollBy(0, 4)); }, 70, "the phone portfolio scrolling, 4 px per step");
  },

  /** The phone studio orbit again: the drag starts in empty space (no hovered part) and the canvas is not focused. */
  async phoneorbit(page) {
    await demoStep(page, "create");
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4500);
    const canvas = page.locator("canvas").first();
    const box = await canvas.boundingBox();
    if (!box) throw new Error("no canvas");
    const x0 = box.x + box.width * 0.08, y0 = box.y + box.height * 0.9;
    await page.mouse.move(x0, y0);
    await pause(page, 300);
    await page.mouse.down();
    await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
    await sequence(page, "p08-phone-orbit-clean", 90, async (i) => { await page.mouse.move(x0 + (i + 1) * 2.2, y0); }, 200, "real drag from empty space, 2.2 px per step");
    await page.mouse.up();
  },

  async phone(page) {
    await demoStep(page, "create");
    await settle(page, 2500);
    await shot(page, "p01-phone-types");
    await page.getByRole("button", { name: new RegExp(`^${esc(L("garment:types.chapan"))}`) }).first().click();
    await settle(page, 1500);
    for (let i = 0; i < 10; i++) {
      if (await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.save") }), exact: true }).isVisible({ timeout: 600 }).catch(() => false)) break;
      await page.getByRole("button", { name: L("create:next", { step: L("create:design.steps.design") }), exact: true }).click().catch(() => undefined);
      await pause(page, 700);
    }
    await settle(page, 2500);
    await shot(page, "p02-phone-shape");
    await page.getByRole("radio", { name: L("create:design.fabric"), exact: true }).click();
    await settle(page, 800);
    await tap(page, "button", L("create:design.whole"));
    await tap(page, "option", fabricName("adras-madder-saffron"));
    await settle(page, 2200);
    await shot(page, "p03-phone-fabric");
    // The studio of the film's chapan (V2), touch drag on the 3D.
    await page.goto(`${base}${state.studioUrl}`, { waitUntil: "networkidle" });
    await settle(page, 4500);
    await shot(page, "p04-phone-studio");
    const canvas = page.locator("canvas").first();
    const box = await canvas.boundingBox();
    if (box) {
      const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.5;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await sequence(page, "p05-phone-orbit", 60, async (i) => { await page.mouse.move(cx + (i + 1) * 3, cy); }, 200, "real drag on the phone studio");
      await page.mouse.up();
    }
    await demoStep(page, "folio");
    await settle(page, 3000);
    await shot(page, "p06-phone-folio");
    await sequence(page, "p07-phone-folio-scroll", 60, async (i) => { if (i > 0) await page.mouse.wheel(0, 20); }, 120, "real scroll on the phone portfolio");
  },
};

/* ------------------------------------------------------------------ run */

const desktop = await newContext("desktop");
const page = await desktop.newPage();
watch(page);
let current = page;
try {
  for (const name of stages) {
    const fn = STAGES[name] ?? PHONE_STAGES[name];
    if (!fn) throw new Error(`unknown stage ${name}`);
    console.log(`stage ${name}`);
    if (PHONE_STAGES[name]) {
      const phone = await newContext("phone");
      current = await phone.newPage();
      watch(current);
      await fn(current);
      await phone.close();
      current = page;
    } else await fn(page);
    saveState();
  }
} catch (err) {
  await current.screenshot({ path: path.join(OUT, `failed-${Date.now()}.png`) }).catch(() => undefined);
  console.error("FAILED:", err.message.split("\n")[0]);
  process.exitCode = 1;
} finally {
  await desktop.close();
  await browser.close();
  console.log("problems:", problems.length ? problems.slice(0, 10) : "none");
}
