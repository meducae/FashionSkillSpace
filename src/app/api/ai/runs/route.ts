/**
 * POST /api/ai/runs — start an AI run (kind + ids + optional focus/instructions). 201 → AiRunDetail.
 *   503 when AI cannot run right now (ai_disabled | codex_missing | auth_required | usage_limited + retryAt);
 *   no run is created in that case.
 * GET  /api/ai/runs?designId=|versionId=|briefId=&kind=&limit= — recent runs the viewer may read.
 * OWNER: atelier-ai.
 */
import { z } from "zod";
import { AI_RUN_KINDS } from "@/contracts/ai";
import { aiRunRequestSchema } from "@/features/ai/api-types";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseQuery, readJson } from "@/server/http";
import { chargeAiRun } from "@/server/ai/budget";
import { aiRoute, uiLocale } from "@/server/ai/http";
import { clientAddress } from "@/server/auth/rate-limit";
import { listRuns, startRun } from "@/server/ai/service";

export const POST = aiRoute(async (request: Request) => {
  assertSameOrigin(request);
  const viewer = await requireViewer();
  const input = await readJson(request, aiRunRequestSchema, { maxBytes: 320 * 1024 });
  chargeAiRun(clientAddress(request.headers)); // optional public-instance budget (D-021); no cap unless configured
  const detail = await startRun(getContext(), viewer, input, getContext, { locale: await uiLocale() });
  return json(detail, 201);
});

const listQuery = z
  .object({
    kind: z.enum(AI_RUN_KINDS).optional(),
    projectId: z.string().max(80).optional(),
    designId: z.string().max(80).optional(),
    versionId: z.string().max(80).optional(),
    briefId: z.string().max(80).optional(),
    limit: z.coerce.number().int().min(1).max(30).optional(),
  })
  .strict();

export const GET = aiRoute(async (request: Request) => {
  const viewer = await requireViewer();
  const filter = parseQuery(request, listQuery);
  return json({ runs: listRuns(getContext(), viewer, filter) });
});
