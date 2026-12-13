/**
 * Runs once per e2e run, after Playwright has started the web server. OWNER: atelier-qa.
 *
 * Against the QA server: migrate and seed this run's fresh data dir (`QA_DATA_DIR`, set in playwright.config.ts)
 * with the platform's own scripts, so every run starts from the same labelled demo data, and prune data dirs of
 * older runs. Skip seeding with QA_SKIP_SEED=1. Against any other server nothing is written.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import type { FullConfig } from "@playwright/test";

const ROOT = path.resolve(__dirname, "../..");
const KEEP_RUNS = 2;

function runScript(name: string, env: NodeJS.ProcessEnv): void {
  const started = Date.now();
  execFileSync("npm", ["run", "--silent", name], { cwd: ROOT, env, stdio: "inherit", timeout: 600_000 });
  console.log(`[qa] npm run ${name} finished in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

/** Remove data dirs of older runs (only `.data/qa/run-*`, never anything else). */
/** Remove output dirs of older runs (only `test-results/run-*`), keeping the newest few for their traces. */
function pruneOldOutputs(): void {
  const parent = path.join(ROOT, "test-results");
  if (!existsSync(parent)) return;
  const current = `run-${process.env.QA_RUN_ID ?? ""}`;
  const runs = readdirSync(parent).filter((d) => /^run-\d{4}-/.test(d) && d !== current).sort().reverse();
  for (const old of runs.slice(4)) rmSync(path.join(parent, old), { recursive: true, force: true });
}

function pruneOldRuns(current: string): void {
  const parent = path.join(ROOT, ".data/qa");
  if (!existsSync(parent)) return;
  const runs = readdirSync(parent)
    .filter((d) => /^run-\d{4}-\d{2}-\d{2}T/.test(d) && path.join(".data/qa", d) !== current)
    .sort()
    .reverse();
  for (const old of runs.slice(KEEP_RUNS - 1)) rmSync(path.join(parent, old), { recursive: true, force: true });
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  const qaPort = String(process.env.QA_PORT ?? 3009);
  const baseURL = config.projects[0]?.use.baseURL ?? `http://127.0.0.1:${qaPort}`;
  const isQaServer = new URL(baseURL).port === qaPort;
  const dataDir = process.env.QA_DATA_DIR ?? ".data/qa";
  console.log(`[qa] target ${baseURL}${isQaServer ? ` (QA server, data dir ${dataDir})` : " (external server, read-only)"}`);

  pruneOldOutputs();
  if (isQaServer && process.env.QA_SKIP_SEED !== "1") {
    pruneOldRuns(dataDir);
    // QA_SEED=product-fixture seeds atelier-product's rehearsal story (e2e/rehearsal.spec.ts); default: dev content.
    const env = { ...process.env, ATELIER_DATA_DIR: dataDir, ...(process.env.QA_SEED ? { ATELIER_SEED: process.env.QA_SEED } : {}) };
    const haveMigrate = existsSync(path.join(ROOT, "scripts/db-migrate.ts"));
    const haveSeed = existsSync(path.join(ROOT, "scripts/db-seed.ts"));
    if (haveMigrate) runScript("db:migrate", env);
    if (haveSeed) runScript("db:seed", env);
    if (!haveMigrate || !haveSeed) console.log("[qa] db scripts not present yet (platform): running without migrate/seed");
  }

  // Warm the dev server (first compile of the root layout) so the first test does not pay for it.
  const res = await fetch(`${baseURL}/`, { headers: { "Accept-Language": "en" } }).catch((err: unknown) => err);
  if (!(res instanceof Response)) throw new Error(`[qa] server at ${baseURL} is not reachable: ${String(res)}`);
  console.log(`[qa] GET / → ${res.status}`);
}
