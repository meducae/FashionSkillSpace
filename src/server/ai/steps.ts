/**
 * The run timeline. Steps are recorded only when the corresponding work really starts/ends; `detail` is a
 * JSON object of language-neutral facts (counts, seconds, tokens) that the UI renders through ICU messages
 * (messages/<locale>/ai.json → steps.<key>.<status>). OWNER: atelier-ai.
 */
import type { AiRunStep, AiStepKey } from "@/contracts/ai";

export type StepParams = Record<string, string | number>;

export function encodeDetail(params: StepParams | undefined): string | undefined {
  if (!params || Object.keys(params).length === 0) return undefined;
  return JSON.stringify(params);
}

export function decodeDetail(detail: string | undefined): StepParams {
  if (!detail) return {};
  try {
    const value = JSON.parse(detail) as unknown;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).filter(
          (e): e is [string, string | number] => typeof e[1] === "string" || typeof e[1] === "number",
        ),
      );
    }
  } catch {
    /* legacy free-text detail */
  }
  return { text: detail };
}

export class StepLog {
  private steps: AiRunStep[];

  constructor(
    initial: readonly AiRunStep[],
    private readonly now: () => string,
    private readonly onChange: (steps: AiRunStep[], changed: AiRunStep) => void,
  ) {
    this.steps = initial.map((s) => ({ ...s }));
  }

  list(): AiRunStep[] {
    return this.steps.map((s) => ({ ...s }));
  }

  active(): AiStepKey | null {
    return [...this.steps].reverse().find((s) => s.status === "active")?.key ?? null;
  }

  private upsert(key: AiStepKey, status: AiRunStep["status"], params?: StepParams, merge = true): void {
    const existing = this.steps.find((s) => s.key === key);
    const previous = merge && existing ? decodeDetail(existing.detail) : {};
    const detail = encodeDetail({ ...previous, ...params });
    const step: AiRunStep = { key, status, at: this.now(), ...(detail ? { detail } : {}) };
    if (existing) Object.assign(existing, step);
    else this.steps.push(step);
    if (existing && !detail) delete existing.detail;
    this.onChange(this.list(), { ...step });
  }

  start(key: AiStepKey, params?: StepParams): void {
    this.upsert(key, "active", params, false);
  }

  /** Update facts of a step without changing its status (e.g. Codex reconnect attempts). */
  note(key: AiStepKey, params: StepParams): void {
    const existing = this.steps.find((s) => s.key === key);
    this.upsert(key, existing?.status ?? "active", params, true);
  }

  done(key: AiStepKey, params?: StepParams): void {
    this.upsert(key, "done", params, true);
  }

  /** Mark whatever is active as failed (the step where the run stopped). */
  failActive(params?: StepParams): void {
    const key = this.active();
    if (key) this.upsert(key, "failed", params, true);
  }
}
