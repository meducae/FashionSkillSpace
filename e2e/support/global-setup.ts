/**
 * Runs once per e2e run, after Playwright has started (or reused) the web server. OWNER: atelier-qa.
 *
 * Against the QA server: migrate and seed .data/qa with the platform's own scripts, so every run starts from the
 * same labelled demo data (`npm run db:migrate`, `npm run db:seed`; the seed is an idempotent reset).
 * Skip with QA_SKIP_SEED=1. Against any other server nothing is written.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import type { FullConfig } from "@playwright/test";

const ROOT = path.resolve(__dirname, "../..");

function runScript(name: string, env: NodeJS.ProcessEnv): void {
  const started = Date.now();
  execFileSync("npm", ["run", "--silent", name], { cwd: ROOT, env, stdio: "inherit", timeout: 600_000 });
  console.log(`[qa] npm run ${name} finished in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL ?? "http://127.0.0.1:3009";
  const isQaServer = new URL(baseURL).port === "3009";
  console.log(`[qa] target ${baseURL}${isQaServer ? " (QA server, data dir .data/qa)" : " (external server, read-only)"}`);

  if (isQaServer && process.env.QA_SKIP_SEED !== "1") {
    const env = { ...process.env, ATELIER_DATA_DIR: ".data/qa" };
    const haveMigrate = existsSync(path.join(ROOT, "scripts/db-migrate.ts"));
    const haveSeed = existsSync(path.join(ROOT, "scripts/db-seed.ts"));
    if (haveMigrate) runScript("db:migrate", env);
    if (haveSeed) runScript("db:seed", env);
    if (!haveMigrate || !haveSeed) {
      console.log("[qa] db scripts not present yet (platform): running without migrate/seed");
    }
  }

  // Warm the dev server (first compile of the root layout) so the first test does not pay for it.
  const res = await fetch(`${baseURL}/`, { headers: { "Accept-Language": "en" } }).catch((err: unknown) => err);
  if (res instanceof Error || !(res instanceof Response)) {
    throw new Error(`[qa] server at ${baseURL} is not reachable: ${String(res)}`);
  }
  console.log(`[qa] GET / → ${res.status}`);
}
