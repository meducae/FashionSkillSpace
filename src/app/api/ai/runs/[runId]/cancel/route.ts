/** POST /api/ai/runs/:runId/cancel — stop a queued or running run (kills the Codex process). OWNER: atelier-ai. */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseId } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { cancelRun } from "@/server/ai/service";

export const POST = aiRoute(async (request: Request, { params }: { params: Promise<{ runId: string }> }) => {
  assertSameOrigin(request);
  const { runId } = await params;
  const viewer = await requireViewer();
  return json(cancelRun(getContext(), viewer, parseId(runId)));
});
