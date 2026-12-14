#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film): QA — how long each headline is READABLE: fully revealed (every word out of its
 * mask) AND at full effective opacity (product of the opacities of all its ancestors ≥ 0.98), measured frame by frame.
 *   node scripts/film-qa-text.mjs http://localhost:3015 [--step 2]
 */
import { chromium } from "@playwright/test";

const [base] = process.argv.slice(2);
const args = process.argv.slice(2);
const step = Number(args.includes("--step") ? args[args.indexOf("--step") + 1] : 2);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.25 })).newPage();
await page.goto(`${base}/internal/film`, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__filmReady === true, null, { timeout: 300_000 });
const frames = await page.evaluate(() => window.__filmInfo.frames);
const seen = new Map();
for (let n = 0; n < frames; n += step) {
  const visible = await page.evaluate(async (f) => {
    await window.__setFrame(f);
    return [...document.querySelectorAll("[data-headline]")].filter((el) => {
      if (el.getAttribute("data-full") !== "1") return false;
      let o = 1;
      for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      return o >= 0.98;
    }).map((el) => el.getAttribute("data-headline"));
  }, n);
  for (const text of visible) {
    const r = seen.get(text) ?? { first: n, last: n, frames: 0 };
    r.last = n; r.frames += step;
    seen.set(text, r);
  }
}
await browser.close();
let bad = 0;
for (const [text, r] of seen) {
  const s = r.frames / 60;
  if (s < 1.2) bad++;
  console.log(`${s >= 1.2 ? "ok  " : "SHORT"} ${s.toFixed(2).padStart(5)} s  ${(r.first / 60).toFixed(2).padStart(6)}–${(r.last / 60).toFixed(2).padStart(6)}  ${text}`);
}
console.log(bad ? `${bad} headline(s) under 1.2 s` : "every headline readable ≥ 1.2 s");
