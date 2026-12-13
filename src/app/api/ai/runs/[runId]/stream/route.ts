/**
 * GET /api/ai/runs/:runId/stream — Server-Sent Events with the run's real progress:
 *   event: run   data: { id, status, steps, queuePosition, error, retryAt }
 * The stream ends when the run reaches a terminal status; clients then refetch the detail.
 * OWNER: atelier-ai.
 */
import type { AiRunStatus } from "@/contracts/ai";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { parseId } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { subscribeRun, type RunUpdate } from "@/server/ai/run-events";
import { getRunDetail } from "@/server/ai/service";

const TERMINAL: ReadonlySet<AiRunStatus> = new Set(["succeeded", "failed", "cancelled"]);

export const GET = aiRoute(async (request: Request, { params }: { params: Promise<{ runId: string }> }) => {
  const { runId: raw } = await params;
  const runId = parseId(raw);
  const viewer = await requireViewer();
  const detail = getRunDetail(getContext(), viewer, runId); // authorises the subscription

  const encoder = new TextEncoder();
  let cleanup = () => undefined as void;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };
      const send = (update: RunUpdate) => write(`event: run\ndata: ${JSON.stringify(update)}\n\n`);
      const close = () => {
        if (closed) return;
        cleanup();
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const unsubscribe = subscribeRun(runId, (update) => {
        send(update);
        if (TERMINAL.has(update.status)) close();
      });
      const ping = setInterval(() => write(": ping\n\n"), 15_000);
      cleanup = () => {
        unsubscribe();
        clearInterval(ping);
      };
      request.signal.addEventListener("abort", close, { once: true });

      write("retry: 3000\n\n");
      send({
        id: detail.run.id,
        status: detail.run.status,
        steps: detail.run.steps,
        queuePosition: detail.queuePosition,
        error: detail.run.error,
        retryAt: detail.retryAt,
      });
      if (TERMINAL.has(detail.run.status)) close();
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
});
