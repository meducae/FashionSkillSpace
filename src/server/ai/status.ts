/**
 * Codex availability without spending model quota: binary present + version, login status
 * (`codex login status`, ~0.1 s), and the usage-limit reset time learned from real runs. OWNER: atelier-ai.
 */
import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access } from "node:fs/promises";
import type { AiConfig } from "./config";

interface Cache {
  version?: { at: number; value: string | null };
  login?: { at: number; value: "signed_in" | "signed_out" | "unknown" };
  usageLimitedUntil?: string | null;
}

const holder = globalThis as typeof globalThis & { __atelierAiStatus?: Cache };
const cache: Cache = (holder.__atelierAiStatus ??= {});

const VERSION_TTL = 10 * 60_000;
const LOGIN_TTL = 60_000;

function run(bin: string, args: string[], env: NodeJS.ProcessEnv, timeoutMs: number): Promise<{ code: number; stdout: string }> {
  return new Promise((resolve) => {
    execFile(bin, args, { env, timeout: timeoutMs, maxBuffer: 64 * 1024 }, (error, stdout, stderr) => {
      const code = error ? (typeof (error as { code?: unknown }).code === "number" ? ((error as { code: number }).code) : 1) : 0;
      resolve({ code, stdout: `${stdout ?? ""}${stderr ?? ""}` });
    });
  });
}

export async function binaryPresent(cfg: AiConfig): Promise<boolean> {
  try {
    // The test double is a script run through node, so it only needs to be readable.
    await access(cfg.codexBin, cfg.testDouble ? constants.R_OK : constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export async function codexVersion(cfg: AiConfig): Promise<string | null> {
  if (cache.version && Date.now() - cache.version.at < VERSION_TTL) return cache.version.value;
  const { code, stdout } = await run(cfg.codexBin, ["--version"], minimalEnv(cfg), 5000);
  const value = code === 0 ? stdout.trim().split("\n")[0] || null : null;
  cache.version = { at: Date.now(), value };
  return value;
}

function minimalEnv(cfg: AiConfig): NodeJS.ProcessEnv {
  const env: Record<string, string> = { CODEX_HOME: cfg.codexHome, NO_COLOR: "1" };
  for (const key of ["PATH", "HOME", "TMPDIR", "USER"]) if (process.env[key]) env[key] = process.env[key]!;
  return env as unknown as NodeJS.ProcessEnv;
}

/** `codex login status` in the isolated home. Cached for a minute; `force` bypasses the cache. */
export async function loginState(cfg: AiConfig, force = false): Promise<"signed_in" | "signed_out" | "unknown"> {
  if (!force && cache.login && Date.now() - cache.login.at < LOGIN_TTL) return cache.login.value;
  const { code, stdout } = await run(cfg.codexBin, ["login", "status"], minimalEnv(cfg), 8000);
  const value = /logged in/i.test(stdout) && !/not logged in/i.test(stdout) ? "signed_in" : code === 1 || /not logged in/i.test(stdout) ? "signed_out" : "unknown";
  cache.login = { at: Date.now(), value };
  return value;
}

export function forgetLoginState(): void {
  cache.login = undefined;
}

/** Remember a usage-limit reset learned from a real run. */
export function noteUsageLimit(retryAt: string | null, now = Date.now()): void {
  // Without a parsable reset time, back off for 15 minutes rather than hammering a limited account.
  cache.usageLimitedUntil = retryAt ?? new Date(now + 15 * 60_000).toISOString();
}

export function clearUsageLimit(): void {
  cache.usageLimitedUntil = null;
}

/** The known reset time if the limit is still in force, else null. */
export function usageLimitedUntil(now = Date.now()): string | null {
  const until = cache.usageLimitedUntil;
  if (!until) return null;
  if (Date.parse(until) <= now) {
    cache.usageLimitedUntil = null;
    return null;
  }
  return until;
}
