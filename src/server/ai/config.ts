/**
 * AI layer configuration (local Codex CLI bridge, architecture §6, decision D-006). OWNER: atelier-ai.
 * Read lazily so tests and scripts can set process.env before first use.
 *
 *   CODEX_BIN                    path to the codex binary (default: the ChatGPT.app bundled CLI)
 *   ATELIER_AI_MODEL             model id (default gpt-6.2-astra)
 *   ATELIER_AI_CONCURRENCY       parallel Codex processes, 1–2 (default 1: the login is shared with other tools)
 *   ATELIER_AI_DISABLED          "1" turns every AI capability into an explicit "unavailable" state
 *   ATELIER_CODEX_AUTH_SOURCE    auth.json to link into the isolated CODEX_HOME (default ~/.codex/auth.json)
 *   ATELIER_AI_EFFORT_<KIND>     per-task reasoning effort override, e.g. ATELIER_AI_EFFORT_CREATIVE_REVIEW=high
 *   ATELIER_AI_TIMEOUT_<KIND>    per-task timeout override in seconds
 *   ATELIER_AI_TEST_DOUBLE       "1" + CODEX_BIN pointing at src/server/ai/codex/__fixtures__/fake-codex.mjs → the
 *                                deterministic test double (e2e only). Runs are recorded with model "test-double" and
 *                                the UI labels them; FAKE_CODEX_* variables are passed through to the double only.
 *                                Refused when NODE_ENV=production unless ATELIER_E2E=1 is also set (then AI reports
 *                                codex_missing instead of ever answering with the double).
 */
import os from "node:os";
import path from "node:path";
import type { AiRunKind } from "@/contracts/ai";
import { dataDir } from "@/server/env";

export const DEFAULT_CODEX_BIN =
  "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex";
export const DEFAULT_MODEL = "gpt-6.2-astra";

export const REASONING_EFFORTS = ["minimal", "low", "medium", "high", "xhigh"] as const;
export type ReasoningEffort = (typeof REASONING_EFFORTS)[number];

export interface TaskSettings {
  effort: ReasoningEffort;
  timeoutMs: number;
}

/**
 * Frugal defaults (lead decision after the shared-login usage limit): low effort for change notes,
 * medium for the judgement tasks. Numbers behind these choices: docs/research/ai-evaluation.md.
 */
const DEFAULT_TASK_SETTINGS: Record<AiRunKind, TaskSettings> = {
  creative_review: { effort: "medium", timeoutMs: 240_000 },
  project_plan: { effort: "medium", timeoutMs: 240_000 },
  talent_match: { effort: "medium", timeoutMs: 200_000 },
  change_note: { effort: "low", timeoutMs: 90_000 },
  brief_check: { effort: "low", timeoutMs: 150_000 },
  colour_story: { effort: "low", timeoutMs: 90_000 },
  garment_proposal: { effort: "low", timeoutMs: 120_000 },
};

function isEffort(value: string | undefined): value is ReasoningEffort {
  return !!value && (REASONING_EFFORTS as readonly string[]).includes(value);
}

export function taskSettings(kind: AiRunKind): TaskSettings {
  const key = kind.toUpperCase();
  const base = DEFAULT_TASK_SETTINGS[kind];
  const effort = process.env[`ATELIER_AI_EFFORT_${key}`]?.trim();
  const timeout = Number(process.env[`ATELIER_AI_TIMEOUT_${key}`]);
  return {
    effort: isEffort(effort) ? effort : base.effort,
    timeoutMs: Number.isFinite(timeout) && timeout >= 10 ? Math.round(timeout * 1000) : base.timeoutMs,
  };
}

export interface AiConfig {
  codexBin: string;
  model: string;
  /** Isolated CODEX_HOME: minimal config, no MCP servers/plugins/hooks; auth.json linked from authSource. */
  codexHome: string;
  authSource: string;
  /** Parent directory of the per-run temp dirs. */
  runsDir: string;
  concurrency: number;
  disabled: boolean;
  /** The e2e test double is active (never on by accident: needs both the flag and the fixture path). */
  testDouble: boolean;
}

const warned = new Set<string>();
function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  console.error(message);
}

export function aiConfig(): AiConfig {
  const concurrency = Number(process.env.ATELIER_AI_CONCURRENCY);
  const codexBin = process.env.CODEX_BIN?.trim() || DEFAULT_CODEX_BIN;
  const wantsDouble = process.env.ATELIER_AI_TEST_DOUBLE === "1" && path.basename(codexBin) === "fake-codex.mjs";
  const productionGuard = process.env.NODE_ENV === "production" && process.env.ATELIER_E2E !== "1";
  if (wantsDouble && productionGuard) warnOnce("[ai] ATELIER_AI_TEST_DOUBLE ignored in production (set ATELIER_E2E=1 for e2e builds)");
  const testDouble = wantsDouble && !productionGuard;
  return {
    codexBin,
    model: testDouble ? "test-double" : process.env.ATELIER_AI_MODEL?.trim() || DEFAULT_MODEL,
    codexHome: path.join(dataDir(), "codex-home"),
    authSource: process.env.ATELIER_CODEX_AUTH_SOURCE?.trim() || path.join(os.homedir(), ".codex", "auth.json"),
    runsDir: path.join(os.tmpdir(), "atelier-ai-runs"),
    concurrency: Number.isInteger(concurrency) ? Math.min(2, Math.max(1, concurrency)) : 1,
    disabled: ["1", "true", "on"].includes((process.env.ATELIER_AI_DISABLED ?? "").trim().toLowerCase()),
    testDouble,
  };
}
