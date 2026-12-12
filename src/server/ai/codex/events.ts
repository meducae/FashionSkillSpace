/**
 * Parser for `codex exec --json` (JSONL on stdout). Each line is one event; we map them to the signals the
 * run timeline needs. Observed event shapes (codex-cli 0.171):
 *   {"type":"thread.started","thread_id":"…"}
 *   {"type":"turn.started"}
 *   {"type":"item.started"|"item.updated"|"item.completed","item":{"id":"item_0","type":"reasoning"|"agent_message"|"error"|…,"text"?:"…","message"?:"…"}}
 *   {"type":"error","message":"Reconnecting... 2/5 (…)"}        ← transient, Codex retries itself
 *   {"type":"turn.completed","usage":{"input_tokens":…,"cached_input_tokens":…,"output_tokens":…}}
 *   {"type":"turn.failed","error":{"message":"…"}}
 * OWNER: atelier-ai.
 */

export interface CodexUsage {
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  reasoningOutputTokens: number;
}

export type CodexSignal =
  | { kind: "thread_started"; threadId: string }
  | { kind: "turn_started" }
  | { kind: "reasoning"; itemId: string }
  | { kind: "message"; text: string }
  | { kind: "reconnecting"; attempt: number; of: number; message: string }
  | { kind: "warning"; message: string }
  | { kind: "tool"; itemType: string }
  | { kind: "turn_completed"; usage: CodexUsage | null }
  | { kind: "turn_failed"; message: string }
  | { kind: "error"; message: string };

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Interpret one parsed JSONL event. Unknown events yield no signal. */
export function interpretEvent(event: unknown): CodexSignal | null {
  if (typeof event !== "object" || event === null) return null;
  const e = event as Record<string, unknown>;
  switch (e.type) {
    case "thread.started":
      return { kind: "thread_started", threadId: str(e.thread_id) };
    case "turn.started":
      return { kind: "turn_started" };
    case "turn.completed": {
      const u = (e.usage ?? null) as Record<string, unknown> | null;
      return {
        kind: "turn_completed",
        usage: u
          ? {
              inputTokens: num(u.input_tokens),
              cachedInputTokens: num(u.cached_input_tokens),
              outputTokens: num(u.output_tokens),
              reasoningOutputTokens: num(u.reasoning_output_tokens),
            }
          : null,
      };
    }
    case "turn.failed": {
      const err = (e.error ?? {}) as Record<string, unknown>;
      return { kind: "turn_failed", message: str(err.message) || "turn failed" };
    }
    case "error": {
      const message = str(e.message);
      const m = /^Reconnecting\.\.\.\s*(\d+)\/(\d+)/.exec(message);
      if (m) return { kind: "reconnecting", attempt: Number(m[1]), of: Number(m[2]), message };
      return { kind: "error", message };
    }
    case "item.started":
    case "item.updated":
    case "item.completed": {
      const item = (e.item ?? {}) as Record<string, unknown>;
      const itemType = str(item.type);
      if (itemType === "reasoning") return { kind: "reasoning", itemId: str(item.id) };
      if (itemType === "agent_message") {
        return e.type === "item.completed" ? { kind: "message", text: str(item.text) } : null;
      }
      if (itemType === "error") return e.type === "item.completed" ? { kind: "warning", message: str(item.message) } : null;
      // Tools are disabled in our CODEX_HOME; if one appears anyway we surface it (never silently).
      return e.type === "item.started" ? { kind: "tool", itemType: itemType || "unknown" } : null;
    }
    default:
      return null;
  }
}

/**
 * Incremental JSONL splitter: feed stdout chunks, get complete parsed lines. Non-JSON lines are returned as
 * `{ raw }` so the runner can log them without failing the run.
 */
export class JsonlSplitter {
  private buffer = "";

  push(chunk: string): Array<{ event: unknown } | { raw: string }> {
    this.buffer += chunk;
    const out: Array<{ event: unknown } | { raw: string }> = [];
    let newline = this.buffer.indexOf("\n");
    while (newline >= 0) {
      const line = this.buffer.slice(0, newline).trim();
      this.buffer = this.buffer.slice(newline + 1);
      if (line) out.push(parseLine(line));
      newline = this.buffer.indexOf("\n");
    }
    return out;
  }

  /** Flush a trailing line without newline (end of stream). */
  end(): Array<{ event: unknown } | { raw: string }> {
    const line = this.buffer.trim();
    this.buffer = "";
    return line ? [parseLine(line)] : [];
  }
}

function parseLine(line: string): { event: unknown } | { raw: string } {
  try {
    return { event: JSON.parse(line) };
  } catch {
    return { raw: line };
  }
}
