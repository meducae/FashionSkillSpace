/**
 * Per-run update stream (`GET /api/ai/runs/:id/stream`). Brief-level runs (plan, talent) have no project bus,
 * so every run also gets its own channel. A `globalThis` singleton (single Node process, survives HMR).
 * Payloads carry run state only; clients refetch the full detail when the run ends. OWNER: atelier-ai.
 */
import type { AiRunStatus, AiRunStep } from "@/contracts/ai";

export interface RunUpdate {
  id: string;
  status: AiRunStatus;
  steps: AiRunStep[];
  queuePosition: number | null;
  error: { code: string; message: string } | null;
  retryAt: string | null;
}

type Listener = (update: RunUpdate) => void;
const holder = globalThis as typeof globalThis & { __atelierAiRunEvents?: Map<string, Set<Listener>> };
const channels: Map<string, Set<Listener>> = (holder.__atelierAiRunEvents ??= new Map());

export function emitRunUpdate(update: RunUpdate): void {
  const listeners = channels.get(update.id);
  if (!listeners) return;
  for (const listener of [...listeners]) {
    try {
      listener(update);
    } catch (err) {
      console.error("[ai.events] listener failed", err);
    }
  }
}

export function subscribeRun(runId: string, listener: Listener): () => void {
  let set = channels.get(runId);
  if (!set) channels.set(runId, (set = new Set()));
  set.add(listener);
  return () => {
    const current = channels.get(runId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) channels.delete(runId);
  };
}
