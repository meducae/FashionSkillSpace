/**
 * Typed AI errors. Every failure a user can see maps to one of these codes; messages for the UI live in
 * messages/<locale>/ai.json → errors.<code>. OWNER: atelier-ai.
 */
export const AI_ERROR_CODES = [
  "ai_disabled", // turned off by configuration
  "codex_missing", // binary not found / not executable
  "auth_required", // Codex is not signed in (or the token was rejected)
  "usage_limited", // the ChatGPT plan's usage limit is reached; retryAt says when it resets
  "rate_limited", // short-term throttling (429) — transient
  "network", // connection failures / 5xx after Codex's own retries — transient
  "timeout", // our own wall-clock limit
  "cancelled", // a human cancelled the run
  "schema_invalid", // output was not valid JSON for the task schema
  "codex_failed", // any other Codex failure
  "context_unavailable", // the data the task needs is missing (e.g. version without state)
  "invalid_input",
  "forbidden",
  "not_found",
  "proposal_stale", // the line moved since the reviewed version
  "proposal_decided", // proposal was already accepted/rejected
  "interrupted", // the server restarted while the run was queued or running
  "too_many_runs", // per-person budget on the shared Codex login (hourly, or too many active runs)
  "queue_full", // the shared queue is saturated; try again shortly
  "tool_blocked", // the model tried to run a tool; the process was killed and nothing was kept
  "internal",
] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

/** Codes worth one automatic retry (architecture: one retry for transient failures). */
const TRANSIENT: ReadonlySet<AiErrorCode> = new Set(["rate_limited", "network"]);

export class AiError extends Error {
  readonly code: AiErrorCode;
  /** ISO time when retrying makes sense (usage limit reset), if known. */
  readonly retryAt: string | null;
  /** Technical detail for logs and the run record (never secrets). */
  readonly detail: string | null;

  constructor(code: AiErrorCode, message: string, opts: { retryAt?: string | null; detail?: string | null } = {}) {
    super(message);
    this.name = "AiError";
    this.code = code;
    this.retryAt = opts.retryAt ?? null;
    this.detail = opts.detail ?? null;
  }

  get transient(): boolean {
    return TRANSIENT.has(this.code);
  }
}

export function isAiError(value: unknown): value is AiError {
  return value instanceof AiError;
}

/* ------------------------------------------------------------------ */
/* Classifying Codex failure messages                                  */
/* ------------------------------------------------------------------ */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Parse the reset time out of a usage-limit message. Codex phrases it as
 * "try again at 4:44 AM", "try again at Dec 14th, 2026 4:44 AM" or "try again in 2 hours 5 minutes".
 * Clock times are interpreted in the server's local time zone (the CLI formats them that way),
 * and roll over to the next day when already past.
 */
export function parseRetryAt(message: string, now: Date = new Date()): string | null {
  const rel = /try again in\s+((?:\d+\s*(?:days?|hours?|hrs?|minutes?|mins?|seconds?|secs?)[\s,and]*)+)/i.exec(message);
  if (rel) {
    let ms = 0;
    for (const m of rel[1].matchAll(/(\d+)\s*(day|hour|hr|minute|min|second|sec)/gi)) {
      const n = Number(m[1]);
      const unit = m[2].toLowerCase();
      ms += n * (unit.startsWith("day") ? 86_400_000 : unit.startsWith("h") ? 3_600_000 : unit.startsWith("m") ? 60_000 : 1000);
    }
    return ms > 0 ? new Date(now.getTime() + ms).toISOString() : null;
  }

  const abs = /try again at\s+(?:([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\s+)?(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/.exec(
    message,
  );
  if (!abs) return null;
  const [, mon, day, year, hh, mm, ampm] = abs;
  let hours = Number(hh);
  const minutes = Number(mm);
  if (ampm) {
    const pm = ampm.toLowerCase() === "pm";
    if (hours === 12) hours = pm ? 12 : 0;
    else if (pm) hours += 12;
  }
  if (hours > 23 || minutes > 59) return null;
  if (mon && day && year) {
    const monthIndex = MONTHS.indexOf(mon.toLowerCase());
    if (monthIndex < 0) return null;
    return new Date(Number(year), monthIndex, Number(day), hours, minutes, 0, 0).toISOString();
  }
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
  return at.toISOString();
}

/** Map a terminal Codex error message (turn.failed / stderr) to a typed error. */
export function classifyCodexFailure(message: string, now: Date = new Date()): AiError {
  const text = message.trim();
  const short = text.length > 400 ? `${text.slice(0, 400)}…` : text;
  if (/usage limit|purchase more credits|upgrade to (pro|plus)/i.test(text)) {
    return new AiError("usage_limited", "The Codex usage limit has been reached.", {
      retryAt: parseRetryAt(text, now),
      detail: short,
    });
  }
  if (/\b401\b|unauthori[sz]ed|not logged in|login required|missing bearer|invalid[_ ]token|token (has )?expired|refresh token/i.test(text)) {
    return new AiError("auth_required", "Codex is not signed in.", { detail: short });
  }
  if (/\b429\b|rate.?limit|too many requests/i.test(text)) {
    return new AiError("rate_limited", "Codex is throttled right now.", { detail: short });
  }
  if (
    /\b5\d\d\b|stream disconnected|connection (reset|refused|closed)|econnreset|enotfound|etimedout|network|timed out|overloaded|service unavailable|bad gateway/i.test(
      text,
    )
  ) {
    return new AiError("network", "Codex could not reach the model service.", { detail: short });
  }
  return new AiError("codex_failed", "Codex failed to complete the task.", { detail: short });
}
