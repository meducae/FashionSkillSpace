/** GET /api/ai/runs/:runId → AiRunDetail (run, queue position, context chips, proposals, pinned notes). OWNER: atelier-ai. */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, parseId } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { getRunDetail } from "@/server/ai/service";

export const GET = aiRoute(async (_request: Request, { params }: { params: Promise<{ runId: string }> }) => {
  const { runId } = await params;
  const viewer = await getViewer();
  return json(getRunDetail(getContext(), viewer, parseId(runId)));
});
