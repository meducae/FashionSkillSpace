/**
 * Codex process runner: one `codex exec` per attempt in a private temp dir, prompt on stdin, JSONL events on
 * stdout mapped to real progress signals, wall-clock timeout, cancellation (kills the process group), typed
 * errors and one automatic retry for transient failures. OWNER: atelier-ai.
 *
 *   codex exec -m <model> -s read-only --skip-git-repo-check --ephemeral --json
 *     --output-schema schema.json -o last-message.json -c model_reasoning_effort="<effort>" [-i view.png …]
 *   (prompt read from stdin — no argv length limit and not visible in `ps`)
 */
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ReasoningEffort } from "../config";
import { AiError, classifyCodexFailure } from "../errors";
import { interpretEvent, JsonlSplitter, type CodexSignal, type CodexUsage } from "./events";
import type { JsonSchema } from "./strict-schema";

export interface CodexImage {
  /** File name inside the run dir, e.g. "front.png". */
  fileName: string;
  data: Uint8Array;
}

export interface CodexInvocation {
  prompt: string;
  /** Strict-mode JSON Schema for the final answer. */
  schema: JsonSchema;
  images?: CodexImage[];
  effort: ReasoningEffort;
  timeoutMs: number;
  signal?: AbortSignal;
  /** Real progress, in order, as Codex reports it. */
  onSignal?: (signal: CodexSignal) => void;
}

export interface CodexRunnerOptions {
  /** Executable to spawn (the codex binary; `process.execPath` with prefixArgs for the test fake). */
  command: string;
  prefixArgs?: string[];
  model: string;
  codexHome: string;
  /** Parent dir for per-run temp dirs. */
  runsDir: string;
  /** Extra environment for the child (tests). The server's own environment is NOT inherited. */
  env?: Record<string, string>;
  killGraceMs?: number;
  /** Keep the temp dir after the run (debugging). */
  keepRunDir?: boolean;
}

export interface CodexResult {
  /** The final agent message (should be JSON matching the schema). */
  text: string;
  usage: CodexUsage | null;
  threadId: string | null;
  durationMs: number;
  reasoningItems: number;
  warnings: string[];
}

const MAX_STDOUT_BYTES = 8 * 1024 * 1024;
const STDERR_TAIL_BYTES = 8 * 1024;

/**
 * Environment for the child: only what Codex needs. Server secrets never reach the model process, and HOME is
 * the private run dir, so "~" resolves to an empty folder (auth comes from CODEX_HOME — verified with an
 * isolated HOME: `codex login status` still reports the ChatGPT login).
 */
function childEnv(opts: CodexRunnerOptions, runDir: string): NodeJS.ProcessEnv {
  const pick = (key: string): Record<string, string> => {
    const value = process.env[key];
    return value ? { [key]: value } : {};
  };
  const env: Record<string, string> = {
    ...pick("PATH"),
    ...pick("TMPDIR"),
    ...pick("HTTPS_PROXY"),
    ...pick("HTTP_PROXY"),
    ...pick("NO_PROXY"),
    ...pick("SSL_CERT_FILE"),
    HOME: runDir,
    LANG: "en_US.UTF-8",
    NO_COLOR: "1",
    CODEX_HOME: opts.codexHome,
    ...opts.env,
  };
  // Next's ProcessEnv typing requires NODE_ENV; Codex does not need it.
  return env as unknown as NodeJS.ProcessEnv;
}

export function buildCodexArgs(
  opts: Pick<CodexRunnerOptions, "model">,
  files: { schema: string; output: string; images: string[] },
  effort: ReasoningEffort,
): string[] {
  return [
    "exec",
    "-m",
    opts.model,
    "-s",
    "read-only",
    "--skip-git-repo-check",
    "--ephemeral",
    "--json",
    "--color",
    "never",
    "--output-schema",
    files.schema,
    "-o",
    files.output,
    "-c",
    `model_reasoning_effort=${JSON.stringify(effort)}`,
    ...files.images.flatMap((image) => ["-i", image]),
  ];
}

function killTree(pid: number | undefined, signal: NodeJS.Signals): void {
  if (!pid) return;
  try {
    process.kill(-pid, signal); // the whole process group (spawned detached)
  } catch {
    try {
      process.kill(pid, signal);
    } catch {
      /* already gone */
    }
  }
}

/** One attempt. Throws AiError on every failure. */
export async function runCodexOnce(opts: CodexRunnerOptions, inv: CodexInvocation): Promise<CodexResult> {
  if (inv.signal?.aborted) throw new AiError("cancelled", "The run was cancelled.");

  await mkdir(opts.runsDir, { recursive: true, mode: 0o700 });
  const dir = await mkdtemp(path.join(opts.runsDir, "run-"));
  const files = {
    schema: path.join(dir, "schema.json"),
    output: path.join(dir, "last-message.json"),
    images: [] as string[],
  };
  try {
    await writeFile(files.schema, JSON.stringify(inv.schema), { mode: 0o600 });
    for (const image of inv.images ?? []) {
      const safeName = path.basename(image.fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
      const file = path.join(dir, safeName);
      await writeFile(file, image.data, { mode: 0o600 });
      files.images.push(file);
    }

    const started = Date.now();
    const args = [...(opts.prefixArgs ?? []), ...buildCodexArgs(opts, files, inv.effort)];
    const child = spawn(opts.command, args, {
      cwd: dir,
      env: childEnv(opts, dir),
      stdio: ["pipe", "pipe", "pipe"],
      detached: true,
    });

    const splitter = new JsonlSplitter();
    const reasoningIds = new Set<string>();
    const warnings: string[] = [];
    let threadId: string | null = null;
    let usage: CodexUsage | null = null;
    let lastMessage: string | null = null;
    let failure: string | null = null;
    let lastError: string | null = null;
    let stdoutBytes = 0;
    let stderrTail = "";
    let ended: "timeout" | "cancelled" | "overflow" | "tool" | null = null;
    let blockedTool: string | null = null;
    let hardKill: ReturnType<typeof setTimeout> | null = null;

    const handle = (signal: CodexSignal) => {
      switch (signal.kind) {
        case "thread_started":
          threadId = signal.threadId || null;
          break;
        case "reasoning":
          reasoningIds.add(signal.itemId);
          break;
        case "message":
          lastMessage = signal.text;
          break;
        case "warning":
          warnings.push(signal.message);
          break;
        case "tool":
          // AI runs must never execute tools (this Codex build keeps its exec tool on regardless of config).
          // Kill the whole process group at the first tool event: whatever the tool read never reaches an answer.
          warnings.push(`unexpected tool item: ${signal.itemType}`);
          blockedTool = signal.itemType;
          stop("tool");
          break;
        case "turn_completed":
          usage = signal.usage;
          break;
        case "turn_failed":
          failure = signal.message;
          break;
        case "error":
          lastError = signal.message;
          break;
        default:
          break;
      }
      inv.onSignal?.(signal);
    };

    const consume = (items: ReturnType<JsonlSplitter["push"]>) => {
      for (const item of items) {
        if ("raw" in item) {
          warnings.push(`non-JSON output: ${item.raw.slice(0, 200)}`);
          continue;
        }
        const signal = interpretEvent(item.event);
        if (signal) handle(signal);
      }
    };

    const stop = (reason: NonNullable<typeof ended>) => {
      if (ended) return;
      ended = reason;
      // A blocked tool gets no grace period: the process group dies immediately.
      killTree(child.pid, reason === "tool" ? "SIGKILL" : "SIGTERM");
      hardKill = setTimeout(() => killTree(child.pid, "SIGKILL"), opts.killGraceMs ?? 2000);
      hardKill.unref();
    };

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdoutBytes += Buffer.byteLength(chunk);
      if (stdoutBytes > MAX_STDOUT_BYTES) return stop("overflow");
      consume(splitter.push(chunk));
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderrTail = (stderrTail + chunk).slice(-STDERR_TAIL_BYTES);
    });

    const timer = setTimeout(() => stop("timeout"), inv.timeoutMs);
    const onAbort = () => stop("cancelled");
    inv.signal?.addEventListener("abort", onAbort, { once: true });

    const exit = await new Promise<{ code: number | null; spawnError: NodeJS.ErrnoException | null }>((resolve) => {
      let spawnError: NodeJS.ErrnoException | null = null;
      child.on("error", (err: NodeJS.ErrnoException) => {
        spawnError = err;
      });
      child.on("close", (code) => resolve({ code, spawnError }));
      child.stdin.on("error", () => {
        /* EPIPE when the process dies early — the exit path reports the real cause */
      });
      child.stdin.end(inv.prompt, "utf8");
    });
    clearTimeout(timer);
    if (hardKill) clearTimeout(hardKill); // never fire at a recycled process group later
    inv.signal?.removeEventListener("abort", onAbort);
    // Reap anything the CLI left in its process group (no-op when the group is already empty).
    killTree(child.pid, "SIGKILL");
    if (!ended) consume(splitter.end());
    const durationMs = Date.now() - started;

    if (exit.spawnError) {
      const code = exit.spawnError.code;
      if (code === "ENOENT" || code === "EACCES" || code === "ENOTDIR") {
        throw new AiError("codex_missing", "The Codex CLI was not found.", { detail: `${code}: ${opts.command}` });
      }
      throw new AiError("codex_failed", "Codex could not be started.", { detail: exit.spawnError.message });
    }
    if (ended === "timeout") {
      throw new AiError("timeout", "The model did not answer in time.", { detail: `after ${inv.timeoutMs} ms` });
    }
    if (ended === "cancelled") throw new AiError("cancelled", "The run was cancelled.");
    if (ended === "overflow") throw new AiError("codex_failed", "Codex produced too much output.");
    if (ended === "tool") {
      throw new AiError("tool_blocked", "The model tried to use a tool; the run was stopped and nothing was kept.", {
        detail: `tool item: ${blockedTool}`,
      });
    }
    if (failure) throw classifyCodexFailure(failure);

    const fileText = (await readFile(files.output, "utf8").catch(() => "")).trim();
    const text = fileText || (lastMessage ?? "").trim();
    if (exit.code !== 0 && !text) {
      const reason = lastError ?? stderrTail.trim().split("\n").slice(-3).join(" | ");
      const classified = classifyCodexFailure(reason || `codex exited with ${exit.code}`);
      throw classified.code === "codex_failed"
        ? new AiError("codex_failed", classified.message, { detail: `exit ${exit.code}: ${reason}`.slice(0, 500) })
        : classified;
    }
    if (!text) throw new AiError("codex_failed", "Codex finished without an answer.", { detail: lastError });

    return { text, usage, threadId, durationMs, reasoningItems: reasoningIds.size, warnings };
  } finally {
    if (!opts.keepRunDir) await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Run with one retry for transient failures (rate limit / network). `onRetry` is told before the 2nd attempt. */
export async function runCodex(
  opts: CodexRunnerOptions,
  inv: CodexInvocation,
  hooks: { onRetry?: (error: AiError, attempt: number) => void; retryDelayMs?: number } = {},
): Promise<CodexResult & { attempts: number }> {
  try {
    return { ...(await runCodexOnce(opts, inv)), attempts: 1 };
  } catch (error) {
    if (!(error instanceof AiError) || !error.transient || inv.signal?.aborted) throw error;
    hooks.onRetry?.(error, 2);
    await new Promise((resolve) => setTimeout(resolve, hooks.retryDelayMs ?? 1500));
    if (inv.signal?.aborted) throw new AiError("cancelled", "The run was cancelled.");
    return { ...(await runCodexOnce(opts, inv)), attempts: 2 };
  }
}
