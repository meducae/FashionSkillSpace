// A real rehearsal of the presentation's live demo (D-021, docs/product/presentation-script.md), recorded as video.
// Every step goes through the UI exactly as the presenter does it, in one window, and both AI runs are real. It
// WRITES to the target (a version, a sign-off, an approval), so run it on the live demo and then restore the
// starting state: scripts/lead-live-demo.sh reset.
// Usage: node scripts/presentation-rehearsal.mjs <baseUrl> [outDir=deliverables]
import { mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const [base, outDir = "deliverables"] = process.argv.slice(2);
if (!base) {
  console.error("usage: node scripts/presentation-rehearsal.mjs <baseUrl> [outDir]");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });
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
const rail = (name) => page.getByRole("navigation", { name: "Demo path" }).getByRole("link", { name });

async function step(label, fn) {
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
  await page.getByRole("grid", { name: "Parts" }).getByRole("row", { name: new RegExp(part) }).first().click();
  await pause(700);
  await page.getByRole("button", { name: /^Colour #/ }).first().click();
  await page.getByRole("listbox", { name: "Palette" }).getByRole("option", { name: swatch }).click();
  await pause(500);
  await page.keyboard.press("Escape");
  await pause(700);
}

try {
  await step("slide 1 (signed in as the designer)", async () => {
    await page.goto(`${base}/demo/step/start`, { waitUntil: "networkidle" });
    await pause(5000);
  });
  for (const n of [2, 3, 4]) {
    await step(`slide ${n}`, async () => {
      await page.keyboard.press("ArrowRight");
      await pause(n === 4 ? 5000 : 3000);
    });
  }
  demoStart = Date.now();
  await step("0 · open the brief", async () => {
    await page.getByRole("link", { name: /Open the brief/ }).click();
    await page.waitForURL(/\/briefs\//, { timeout: 30_000 });
    await pause(2500);
  });
  await step("1 · inspect the brief", async () => {
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, 700);
      await pause(1600);
    }
  });
  await step("2 · the team", async () => {
    await rail(/^Next: The team/).click();
    await page.waitForURL(/\/projects\/[^/]+$/, { timeout: 30_000 });
    await pause(3500);
  });
  await step("3 · the 3D studio", async () => {
    await rail(/^Next: The 3D studio/).click();
    await page.waitForURL(/\/atelier\//, { timeout: 30_000 });
    await page.getByRole("button", { name: "Save version", exact: true }).waitFor({ timeout: 60_000 });
    await pause(5000);
  });
  await step("4 · AI review of V3 started (real run, runs while we work)", async () => {
    await page.getByRole("tab", { name: "AI" }).click();
    await page.getByRole("tabpanel", { name: "AI" }).getByRole("button", { name: "Review V3" }).click({ timeout: 30_000 });
    await pause(1500);
  });
  await step("5 · the collar note", async () => {
    await page.getByRole("tab", { name: /^Notes/ }).click();
    await pause(2500);
    await page.getByRole("tab", { name: "Inspector" }).click();
    await pause(500);
  });
  await step("6 · collar → Brick terracotta", () => pickColour("Collar", "Brick terracotta"));
  await step("7 · buttons → Mosaic teal", () => pickColour("Buttons", "Mosaic teal"));
  await step("8 · AI review result for V3 (read before saving)", async () => {
    await page.getByRole("tab", { name: "AI" }).click();
    // The review is done when its proposals are on screen (each can be compared in 3D); the disclaimer is static.
    await page.getByRole("tabpanel", { name: "AI" }).getByRole("button", { name: "Compare in 3D" }).first().waitFor({ timeout: 240_000 });
    await pause(4000);
  });
  let savedNumber = 0;
  await step("9 · save V6 with the AI-drafted note (real run)", async () => {
    await page.getByRole("button", { name: "Save version", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Draft the note with AI" }).click();
    await dialog.getByRole("button", { name: "Use this draft" }).click({ timeout: 120_000 });
    await pause(1200);
    const save = dialog.getByRole("button", { name: /^Save V\d+$/ });
    savedNumber = Number((await save.innerText()).replace(/\D/g, ""));
    await save.click();
    await dialog.waitFor({ state: "hidden", timeout: 90_000 });
    await pause(1500);
  });
  await step(`10 · compare V3 → V${savedNumber}`, async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^V3 by / }).click({ modifiers: ["Shift"] });
    await page.getByRole("button", { name: new RegExp(`^V${savedNumber} by `) }).click({ modifiers: ["Shift"] });
    await pause(5000);
  });
  await step("11 · request sign-off", async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Request sign-off", exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Request sign-off", exact: true }).click();
    await dialog.waitFor({ state: "hidden", timeout: 30_000 });
    await pause(1500);
  });
  await step("12 · the art director's sign-off", async () => {
    await rail(/^Next: The sign-off/).click();
    await page.waitForURL(/\/reviews\//, { timeout: 30_000 });
    await pause(3000);
    const scores = page.getByRole("radiogroup", { name: /^Score for / });
    const count = await scores.count();
    for (let i = 0; i < count; i++) {
      await scores.nth(i).getByRole("radio", { name: i === 1 ? "5 of 5" : "4 of 5" }).check({ force: true });
      await pause(400);
    }
    await page.getByRole("textbox", { name: "Summary" }).fill("Tonal collar fixes the neck. Approved.");
    await pause(800);
    await page.getByRole("button", { name: "Approve" }).click();
    await page.getByText(/Evidence recorded/i).first().waitFor({ timeout: 30_000 });
    await pause(3500);
  });
  await step("13 · the designer's Folio", async () => {
    await rail(/^Next: The Folio/).click();
    await page.waitForURL(/\/u\//, { timeout: 30_000 });
    await pause(2500);
    await page.mouse.wheel(0, 900);
    await pause(3000);
  });
  await step("14 · the house's talent discovery", async () => {
    await rail(/^Next: Talent discovery/).click();
    await page.waitForURL(/\/studio\/talent/, { timeout: 30_000 });
    await pause(4500);
  });
  await step("15 · back to the presentation (slide 5)", async () => {
    await rail(/^Presentation/).click();
    await page.waitForURL(/\/presentation/, { timeout: 30_000 });
    await pause(7000);
  });
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  console.log("slide 5:", /Recorded live in this demo/.test(text) ? "LIVE record shown" : "seed fallback shown", "·", text.slice(0, 220));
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
