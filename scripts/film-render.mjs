#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film, D-film-1): render the composition (/internal/film) frame by frame.
 *
 *   node scripts/film-render.mjs <base> --stills 0,1329,2400 [--scale 0.5]          → film/out/stills/f<NNNN>.png
 *   node scripts/film-render.mjs <base> --video film/out/picture.mp4 [--from 0] [--to 5400] [--step 1] [--workers 3]
 *        [--scale 1] [--crf 16] [--jpeg]                                             → H.264, BT.709, 60/step fps
 *   node scripts/film-render.mjs <base> --cues film/out/cues.json                    → the sound cue list from the page
 *   node scripts/film-render.mjs <base> --thumbnail deliverables/ATELIER-3D-launch-film-thumbnail.jpg
 *
 * Each worker opens its own page, takes a contiguous frame range, sets every frame with window.__setFrame(n) (all
 * motion is a pure function of n), screenshots it and pipes it into its own ffmpeg; the segments are then joined
 * without re-encoding. No wall clock is involved, so any frame renders the same on every run.
 */
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const base = args[0];
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const flag = (k) => args.includes(`--${k}`);
if (!base) throw new Error("usage: node scripts/film-render.mjs <base> --stills … | --video … | --cues …");
const scale = Number(opt("scale", "1"));

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"] });

async function openPage(query = "") {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror:", e.message));
  await page.goto(`${base}/internal/film${query}`, { waitUntil: "networkidle", timeout: 300_000 });
  await page.waitForFunction(() => window.__filmReady === true, null, { timeout: 300_000 });
  await page.evaluate(() => document.querySelector("nextjs-portal")?.remove());
  return { ctx, page };
}
const clip = { x: 0, y: 0, width: 1920, height: 1080 };

try {
  if (opt("cues")) {
    const { ctx, page } = await openPage();
    const info = await page.evaluate(() => window.__filmInfo);
    mkdirSync(path.dirname(opt("cues")), { recursive: true });
    writeFileSync(opt("cues"), JSON.stringify(info, null, 1));
    console.log(`cues: ${info.cues.length} → ${opt("cues")}`);
    await ctx.close();
  }
  if (opt("thumbnail")) {
    const { ctx, page } = await openPage("?thumb=1");
    await page.evaluate(() => window.__setFrame(0));
    await page.screenshot({ path: opt("thumbnail"), clip, ...(opt("thumbnail").endsWith(".jpg") ? { type: "jpeg", quality: 92 } : {}) });
    console.log(opt("thumbnail"));
    await ctx.close();
  }
  if (opt("stills")) {
    const { ctx, page } = await openPage();
    mkdirSync("film/out/stills", { recursive: true });
    for (const n of opt("stills").split(",").map(Number)) {
      await page.evaluate((f) => window.__setFrame(f), n);
      const file = `film/out/stills/f${String(n).padStart(4, "0")}.png`;
      await page.screenshot({ path: file, clip });
      console.log(file);
    }
    await ctx.close();
  }
  if (opt("video")) {
    const from = Number(opt("from", "0")), to = Number(opt("to", "5400")), step = Number(opt("step", "1"));
    const workers = Number(opt("workers", "3")), crf = opt("crf", "16"), jpeg = flag("jpeg");
    const fps = 60 / step;
    const frames = [];
    for (let n = from; n < to; n += step) frames.push(n);
    const per = Math.ceil(frames.length / workers);
    const out = opt("video");
    const tmp = path.join("film/out/segments", path.basename(out, ".mp4"));
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    const t0 = Date.now();
    let done = 0;
    const segs = await Promise.all(Array.from({ length: workers }, async (_, w) => {
      const mine = frames.slice(w * per, (w + 1) * per);
      if (!mine.length) return null;
      const seg = path.join(tmp, `seg-${String(w).padStart(2, "0")}.mp4`);
      const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
        "-vf", (jpeg ? "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p" : "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p")
          + ",setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv",
        "-c:v", "libx264", "-preset", "medium", "-crf", crf, "-profile:v", "high", "-g", String(fps * 2), "-bf", "2",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", seg], { stdio: ["pipe", "inherit", "inherit"] });
      const closed = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error(`ffmpeg ${c}`)))));
      const { ctx, page } = await openPage();
      for (const n of mine) {
        await page.evaluate((f) => window.__setFrame(f), n);
        const buf = await page.screenshot({ clip, type: jpeg ? "jpeg" : "png", ...(jpeg ? { quality: Number(opt("quality", "95")) } : {}) });
        if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
        done++;
        if (done % 120 === 0) console.log(`${done}/${frames.length} frames · ${((Date.now() - t0) / done).toFixed(0)} ms/frame`);
      }
      ff.stdin.end();
      await closed;
      await ctx.close();
      return seg;
    }));
    const list = path.join(tmp, "list.txt");
    writeFileSync(list, segs.filter(Boolean).map((s) => `file '${path.resolve(s)}'`).join("\n"));
    await new Promise((res, rej) => spawn("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", out], { stdio: "inherit" })
      .on("close", (c) => (c === 0 ? res() : rej(new Error(`concat ${c}`)))));
    console.log(`${out}: ${frames.length} frames at ${fps} fps in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
} finally {
  await browser.close();
}
