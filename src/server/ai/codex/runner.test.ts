import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AiError } from "../errors";
import type { CodexSignal } from "./events";
import { runCodex, runCodexOnce, type CodexRunnerOptions } from "./runner";

const FAKE = fileURLToPath(new URL("./__fixtures__/fake-codex.mjs", import.meta.url));
const SCHEMA = { type: "object", properties: { note: { type: "string" } }, required: ["note"], additionalProperties: false };

let tmp: string;
let runsDir: string;
let log: string;

function options(scenario: string, extra: Record<string, string> = {}): CodexRunnerOptions {
  return {
    command: process.execPath,
    prefixArgs: [FAKE],
    model: "gpt-6.2-astra",
    codexHome: path.join(tmp, "codex-home"),
    runsDir,
    killGraceMs: 200,
    env: { FAKE_CODEX_SCENARIO: scenario, FAKE_CODEX_LOG: log, ...extra },
  };
}

interface Invocation {
  args: string[];
  cwd: string;
  env: { CODEX_HOME: string | null; HOME: string | null; SHELL: string | null; LEAK_CANARY: string | null };
  prompt: string;
  images: { file: string; exists: boolean }[];
  schema: unknown;
}

async function invocations(): Promise<Invocation[]> {
  const text = await readFile(log, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Invocation);
}

beforeEach(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), "atelier-ai-test-"));
  runsDir = path.join(tmp, "runs");
  log = path.join(tmp, "invocations.jsonl");
});

afterEach(async () => {
  delete process.env.ATELIER_TEST_LEAK_CANARY;
  await rm(tmp, { recursive: true, force: true });
});

describe("runCodexOnce", () => {
  it("returns the final answer, usage and real progress signals; cleans up its temp dir", async () => {
    const output = path.join(tmp, "answer.json");
    await writeFile(output, JSON.stringify({ note: "Shell fabric changed to silk satin." }));
    const signals: CodexSignal["kind"][] = [];
    const result = await runCodexOnce(options("success", { FAKE_CODEX_OUTPUT: output }), {
      prompt: "narrate",
      schema: SCHEMA,
      effort: "low",
      timeoutMs: 10_000,
      onSignal: (s) => signals.push(s.kind),
    });
    expect(JSON.parse(result.text)).toEqual({ note: "Shell fabric changed to silk satin." });
    expect(result.usage).toEqual({ inputTokens: 1200, cachedInputTokens: 200, outputTokens: 340, reasoningOutputTokens: 120 });
    expect(result.threadId).toBe("00000000-fake-thread");
    expect(result.reasoningItems).toBe(1);
    expect(signals).toEqual(["thread_started", "turn_started", "reasoning", "reasoning", "message", "turn_completed"]);
    expect(await readdir(runsDir)).toEqual([]);
  });

  it("invokes codex exec read-only and ephemeral, prompt on stdin, images attached, isolated CODEX_HOME", async () => {
    process.env.ATELIER_TEST_LEAK_CANARY = "server-secret";
    await runCodexOnce(options("success"), {
      prompt: "PROMPT-BODY ünïcödé ʻʼ",
      schema: SCHEMA,
      images: [{ fileName: "front.png", data: new Uint8Array([137, 80, 78, 71]) }, { fileName: "../evil.png", data: new Uint8Array([1]) }],
      effort: "medium",
      timeoutMs: 10_000,
    });
    const [call] = await invocations();
    expect(call.args.slice(0, 3)).toEqual(["exec", "-m", "gpt-6.2-astra"]);
    for (const flag of ["--skip-git-repo-check", "--ephemeral", "--json", "--output-schema", "-o"]) expect(call.args).toContain(flag);
    expect(call.args[call.args.indexOf("-s") + 1]).toBe("read-only");
    expect(call.args).toContain('model_reasoning_effort="medium"');
    expect(call.prompt).toBe("PROMPT-BODY ünïcödé ʻʼ");
    expect(call.schema).toEqual(SCHEMA);
    expect(call.env.CODEX_HOME).toBe(path.join(tmp, "codex-home"));
    expect(call.env.LEAK_CANARY).toBeNull(); // the server environment is not inherited
    expect(call.images).toHaveLength(2);
    expect(call.images.every((i) => i.exists)).toBe(true);
    // file names are sanitised into the (already removed) run dir; compare names, macOS aliases /var → /private/var
    const runDir = path.basename(call.cwd);
    expect(runDir).toMatch(/^run-/);
    // "~" is the private run dir, and no shell is advertised to the child
    expect(path.basename(call.env.HOME ?? "")).toBe(runDir);
    expect(call.env.SHELL).toBeNull();
    expect(call.images.map((i) => path.basename(path.dirname(i.file)))).toEqual([runDir, runDir]);
    expect(call.images.map((i) => path.basename(i.file))).toEqual(["front.png", "evil.png"]);
  });

  it("times out and kills the process", async () => {
    const started = Date.now();
    const error = await runCodexOnce(options("hang"), { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 400 }).catch((e) => e);
    expect(error).toBeInstanceOf(AiError);
    expect((error as AiError).code).toBe("timeout");
    expect(Date.now() - started).toBeLessThan(5000);
    expect(await readdir(runsDir)).toEqual([]);
  });

  it("cancels on abort", async () => {
    const controller = new AbortController();
    const pending = runCodexOnce(options("hang"), {
      prompt: "x",
      schema: SCHEMA,
      effort: "low",
      timeoutMs: 10_000,
      signal: controller.signal,
      onSignal: (s) => {
        if (s.kind === "turn_started") controller.abort();
      },
    });
    const error = await pending.catch((e) => e);
    expect((error as AiError).code).toBe("cancelled");
  });

  it("refuses to start when already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await runCodexOnce(options("success"), {
      prompt: "x",
      schema: SCHEMA,
      effort: "low",
      timeoutMs: 1000,
      signal: controller.signal,
    }).catch((e) => e);
    expect((error as AiError).code).toBe("cancelled");
    expect(await invocations()).toEqual([]);
  });

  it("maps a usage limit to usage_limited with the reset time", async () => {
    const error = (await runCodexOnce(options("usage_limit"), { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 10_000 }).catch(
      (e) => e,
    )) as AiError;
    expect(error.code).toBe("usage_limited");
    const at = new Date(error.retryAt!);
    expect(at.getHours()).toBe(4);
    expect(at.getMinutes()).toBe(44);
    expect(at.getTime()).toBeGreaterThan(Date.now());
  });

  it("maps 401 to auth_required", async () => {
    const error = (await runCodexOnce(options("auth"), { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 10_000 }).catch(
      (e) => e,
    )) as AiError;
    expect(error.code).toBe("auth_required");
  });

  it("maps a crash without events to codex_failed with stderr detail", async () => {
    const error = (await runCodexOnce(options("crash"), { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 10_000 }).catch(
      (e) => e,
    )) as AiError;
    expect(error.code).toBe("codex_failed");
    expect(error.detail).toContain("panicked");
  });

  it("reports a missing binary as codex_missing", async () => {
    const error = (await runCodexOnce(
      { ...options("success"), command: path.join(tmp, "no-such-codex"), prefixArgs: [] },
      { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 10_000 },
    ).catch((e) => e)) as AiError;
    expect(error.code).toBe("codex_missing");
  });

  it("kills the run at the first tool event — nothing the tool read can reach an answer", async () => {
    const started = Date.now();
    const error = (await runCodexOnce(options("tool_item"), { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 10_000 }).catch(
      (e) => e,
    )) as AiError;
    expect(error).toBeInstanceOf(AiError);
    expect(error.code).toBe("tool_blocked");
    expect(error.detail).toContain("command_execution");
    expect(Date.now() - started).toBeLessThan(1400); // killed before the fake could answer with the "leak"
    expect(await readdir(runsDir)).toEqual([]);
  });
});

describe("runCodex (retry)", () => {
  it("retries once after a transient failure", async () => {
    const output = path.join(tmp, "answer.json");
    await writeFile(output, JSON.stringify({ note: "ok" }));
    const retries: string[] = [];
    const result = await runCodex(
      options("transient_once", { FAKE_CODEX_OUTPUT: output, FAKE_CODEX_STATE: path.join(tmp, "state") }),
      { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 10_000 },
      { onRetry: (e) => retries.push(e.code), retryDelayMs: 10 },
    );
    expect(result.attempts).toBe(2);
    expect(retries).toEqual(["network"]);
    expect(JSON.parse(result.text)).toEqual({ note: "ok" });
  });

  it("does not retry a usage limit", async () => {
    const error = (await runCodex(options("usage_limit"), { prompt: "x", schema: SCHEMA, effort: "low", timeoutMs: 10_000 }, { retryDelayMs: 10 }).catch(
      (e) => e,
    )) as AiError;
    expect(error.code).toBe("usage_limited");
    expect(await invocations()).toHaveLength(1);
  });
});
