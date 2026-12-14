#!/usr/bin/env node
/**
 * Local screenshot service for sandboxed sessions (Codex cannot launch Chrome or a dev server itself).
 * OWNER: lead. Runs OUTSIDE any sandbox on 127.0.0.1:3099 (RENDER_PORT).
 *
 *   GET /health
 *   GET /shot?url=<http://127.0.0.1:PORT/...>&out=<project-relative .png>
 *            [&width=1280&height=800&dpr=1&wait=ready|ms|selector:<css>&timeout=45000&fullPage=0]
 *
 * - url must be http on localhost/127.0.0.1 (no external sites).
 * - out must resolve inside the project, end with .png, and not be inside .git or node_modules.
 * - wait=ready waits for `window.__ATELIER_READY__ === true` (set it when the scene has rendered).
 * Response JSON: { ok, out, ms, console: [{type,text}], errors: [string] }.
 */
import http from "node:http";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.RENDER_PORT || 3099);
let browserPromise = null;
let chain = Promise.resolve();

function getBrowser() {
  if (!browserPromise) {
    browserPromise = chromium
      .launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization"] })
      .catch((err) => {
        browserPromise = null;
        throw err;
      });
  }
  return browserPromise;
}

function bad(res, code, message) {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: false, error: message }));
}

function validate(params) {
  const raw = params.get("url");
  const out = params.get("out");
  if (!raw || !out) return { error: "url and out are required" };
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { error: "invalid url" };
  }
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname))
    return { error: "url must be http://127.0.0.1 or http://localhost" };
  const abs = path.resolve(ROOT, out);
  const rel = path.relative(ROOT, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return { error: "out must be inside the project" };
  if (!abs.endsWith(".png")) return { error: "out must end with .png" };
  if (rel.split(path.sep).some((seg) => seg === ".git" || seg === "node_modules"))
    return { error: "out may not be inside .git or node_modules" };
  const num = (k, d, min, max) => Math.min(max, Math.max(min, Number(params.get(k) ?? d) || d));
  return {
    url: url.toString(),
    abs,
    rel,
    width: num("width", 1280, 64, 3840),
    height: num("height", 800, 64, 3840),
    dpr: num("dpr", 1, 1, 3),
    timeout: num("timeout", 45000, 1000, 180000),
    wait: params.get("wait") ?? "ready",
    fullPage: params.get("fullPage") === "1",
    // alpha=1: a transparent PNG (the page's own background must be transparent too, e.g. a WebGL canvas with alpha).
    alpha: params.get("alpha") === "1",
  };
}

async function shoot(job) {
  const started = Date.now();
  const consoleLines = [];
  const errors = [];
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: job.width, height: job.height },
    deviceScaleFactor: job.dpr,
  });
  const page = await context.newPage();
  page.on("console", (m) => consoleLines.length < 120 && consoleLines.push({ type: m.type(), text: m.text().slice(0, 500) }));
  page.on("pageerror", (e) => errors.length < 40 && errors.push(String(e?.message ?? e).slice(0, 800)));
  try {
    await page.goto(job.url, { waitUntil: "load", timeout: job.timeout });
    if (job.wait === "ready") {
      await page.waitForFunction(() => globalThis.__ATELIER_READY__ === true, null, { timeout: job.timeout });
    } else if (job.wait.startsWith("selector:")) {
      await page.waitForSelector(job.wait.slice("selector:".length), { timeout: job.timeout });
    } else {
      await page.waitForTimeout(Math.min(Number(job.wait) || 1000, job.timeout));
    }
    await mkdir(path.dirname(job.abs), { recursive: true });
    await page.screenshot({ path: job.abs, fullPage: job.fullPage, omitBackground: job.alpha });
    return { ok: true, out: job.rel, ms: Date.now() - started, console: consoleLines, errors };
  } catch (err) {
    // Save whatever is on screen to help debugging.
    try {
      await mkdir(path.dirname(job.abs), { recursive: true });
      await page.screenshot({ path: job.abs });
    } catch {}
    return { ok: false, out: job.rel, ms: Date.now() - started, error: String(err?.message ?? err).split("\n")[0], console: consoleLines, errors };
  } finally {
    await context.close().catch(() => {});
  }
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  if (u.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, root: ROOT }));
  }
  if (u.pathname !== "/shot") return bad(res, 404, "not found");
  const job = validate(u.searchParams);
  if (job.error) return bad(res, 400, job.error);
  chain = chain.then(async () => {
    const result = await shoot(job).catch((err) => ({ ok: false, error: String(err?.message ?? err) }));
    res.writeHead(result.ok ? 200 : 500, { "content-type": "application/json" });
    res.end(JSON.stringify(result));
  });
});

server.listen(PORT, "127.0.0.1", () => console.log(`[render-service] http://127.0.0.1:${PORT} root=${ROOT}`));
process.on("SIGTERM", async () => {
  server.close();
  if (browserPromise) (await browserPromise).close().catch(() => {});
  process.exit(0);
});
