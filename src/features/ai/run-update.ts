/** Shape of one frame of GET /api/ai/runs/:id/stream (mirrors src/server/ai/run-events.ts RunUpdate). */
import type { AiRunStatus, AiRunStep } from "@/contracts/ai";
import type { AiRunDetail } from "./api-types";

export interface RunStreamUpdate {
  id: string;
  status: AiRunStatus;
  steps: AiRunStep[];
  queuePosition: number | null;
  error: { code: string; message: string } | null;
  retryAt: string | null;
}

export const TERMINAL_STATUSES: ReadonlySet<AiRunStatus> = new Set(["succeeded", "failed", "cancelled"]);

export function isTerminal(status: AiRunStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

/** Merge a live frame into a detail we already have (output/proposals arrive with the refetch at the end). */
export function applyUpdate(detail: AiRunDetail, update: RunStreamUpdate): AiRunDetail {
  if (detail.run.id !== update.id) return detail;
  return {
    ...detail,
    run: { ...detail.run, status: update.status, steps: update.steps, error: update.error },
    queuePosition: update.queuePosition,
    retryAt: update.retryAt,
  };
}
