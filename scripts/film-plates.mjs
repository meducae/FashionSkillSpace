#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film, D-film-1): render ENGINE PLATES, the real 3D garments of the capture run,
 * in the real viewport at exact camera poses, frame by frame (deterministic: no wall clock, no animation).
 *
 *   node scripts/film-plates.mjs http://localhost:3015 [shot ...]        # default: every shot
 *
 * Each shot = a saved design state from film/data/designs.json (scripts/film-export-designs.mjs) + a camera path.
 * Frames are alpha screenshots (the stage is transparent), converted to WebP (sharp) in film/plates/<shot>/NNNN.webp,
 * with film/plates/<shot>/meta.json (size, dpr, poses, and for "reveal" the flat registration).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const [base, ...only] = process.argv.slice(2);
if (!base) throw new Error("usage: node scripts/film-plates.mjs <baseUrl> [shot ...]");
const designs = JSON.parse(readFileSync("film/data/designs.json", "utf8"));

const deg = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10)); // smootherstep
/** Orbit pose: azimuth θ (0 = front, +z), elevation φ, distance d, fov f (deg), around target t. */
function orbit(t, theta, phi, d, fov) {
  return {
    position: [t[0] + d * Math.sin(deg(theta)) * Math.cos(deg(phi)), t[1] + d * Math.sin(deg(phi)), t[2] + d * Math.cos(deg(theta)) * Math.cos(deg(phi))],
    target: t,
    fov,
  };
}
/** Distance at which a height h (m) fills `fill` of the frame height with vertical fov f. */
const fit = (h, fov, fill) => h / fill / 2 / Math.tan(deg(fov) / 2);
const centre = (b) => [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
const height = (b) => b.max[1] - b.min[1];

const SHOTS = {
  /** Opening macro: the real adras surface of the chapan (V1), a slow lateral drift close to the cloth. */
  macro: { design: "chapanV1", w: 1920, h: 1080, dpr: 1.5, frames: 260,
    pose: (i, n, b) => {
      const t = i / (n - 1);
      const target = [lerp(0.11, 0.02, t), lerp(1.16, 1.2, t), b.max[2] * 0.55];
      return orbit(target, lerp(-16, 4, t), lerp(4, 1, t), lerp(0.42, 0.36, t), 26);
    } },
  /**
   * The drop: a long-lens front view (registers with the flat) → swing to three-quarter as a dolly zoom (the lens widens
   * while the camera comes closer, so the garment keeps its size and only its perspective opens up) → slow orbit.
   * 18° is the longest lens that keeps the engine's depth buffer clean (at ~13 m the lining z-fights the shell).
   */
  reveal: { design: "chapanV1", w: 1920, h: 1080, dpr: 1.5, frames: 420, register: true,
    pose: (i, n, b) => {
      const c = centre(b), hgt = height(b);
      const a = smooth((i - 18) / 150); // swing 18 → 168
      const fov = lerp(18, 30, a);
      const fill = lerp(0.8, 0.8, a);
      const theta = lerp(0, 32, a) + Math.max(0, i - 168) * 0.06;
      return orbit([c[0], c[1], c[2]], theta, lerp(0, 6, a), fit(hgt, fov, fill), fov);
    } },
  /** V2 of the chapan (Atlas · Pomegranate trim), a slow three-quarter turn. */
  chapanV2: { design: "chapanV2", w: 1920, h: 1080, dpr: 1.5, frames: 300,
    pose: (i, n, b) => orbit(centre(b), lerp(38, 8, i / (n - 1)), 5, fit(height(b), 26, 0.8), 26) },
  /** Collection turntables: one per piece, the same move, composited side by side. */
  ...Object.fromEntries(["chapanV2", "jacketV1", "hoodieV1", "coatV1", "vestV1"].map((key) => [`turn-${key}`, {
    design: key, w: 820, h: 1080, dpr: 1.5, frames: 240,
    // One camera for every piece: the same distance and the same target height, so the shoulders line up as on a rail
    // and the true relative lengths show (every type is built on the same base block).
    pose: (i, n, b) => orbit([(b.min[0] + b.max[0]) / 2, 0.98, 0], lerp(-24, 24, i / (n - 1)), 4, fit(1.25, 24, 0.86), 24),
  }])),
};

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
try {
  for (const [id, shot] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(id)) continue;
    const design = designs[shot.design];
    if (!design) throw new Error(`no design ${shot.design}`);
    const ctx = await browser.newContext({ viewport: { width: shot.w, height: shot.h }, deviceScaleFactor: shot.dpr, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") console.error("  page:", m.text()); });
    await page.goto(`${base}/internal/film/plate`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => typeof window.__plateLoad === "function", null, { timeout: 120_000 });
    const info = await page.evaluate((s) => window.__plateLoad(s), design.state);
    await page.evaluate(() => document.querySelector("nextjs-portal")?.remove());
    const dir = path.join("film/plates", id);
    mkdirSync(dir, { recursive: true });
    const poses = [];
    const pending = [];
    const t0 = Date.now();
    const count = Number(process.env.FILM_FRAMES ?? shot.frames);
    for (let i = 0; i < count; i++) {
      const pose = shot.pose(i, shot.frames, info.bounds);
      poses.push(pose);
      await page.evaluate((p) => window.__platePose(p), pose);
      const png = await page.screenshot({ omitBackground: true, type: "png" });
      // Encode off the render loop (libvips threads); at most 6 frames in flight.
      pending.push(sharp(png).webp({ quality: 92, alphaQuality: 100, effort: 1 }).toFile(path.join(dir, `${String(i).padStart(4, "0")}.webp`)));
      if (pending.length >= 6) await Promise.all(pending.splice(0));
      if (i === 0 && shot.register) {
        // Flat registration: the body region's front corners in CSS px at frame 0 (x_cm = 100·x_m, y flipped).
        const b = info.regions.body;
        const z = b.max[2];
        const [tl, br] = await page.evaluate((pts) => window.__plateProject(pts), [[b.min[0], b.max[1], z], [b.max[0], b.min[1], z]]);
        shot.registration = { bodyMetres: b, bodyScreenCss: { left: tl[0], top: tl[1], right: br[0], bottom: br[1] } };
      }
    }
    await Promise.all(pending.splice(0));
    writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ id, design: shot.design, versionId: design.versionId, w: shot.w, h: shot.h, dpr: shot.dpr,
      frames: shot.frames, bounds: info.bounds, regions: info.regions, registration: shot.registration ?? null, poses }, null, 1));
    console.log(`${id}: ${shot.frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
