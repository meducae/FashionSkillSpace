/**
 * POST /api/ai/context — what the AI WOULD see for a run request, summarised as chips (no model call, nothing
 * stored). Same body as POST /api/ai/runs. Lets the panels show "exactly what the AI sees" before a person
 * spends a run. POST because change-note requests carry a design state. OWNER: atelier-ai.
 */
import { aiRunRequestSchema } from "@/features/ai/api-types";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { previewContext } from "@/server/ai/service";

export const POST = aiRoute(async (request: Request) => {
  assertSameOrigin(request);
  const viewer = await requireViewer();
  const input = await readJson(request, aiRunRequestSchema, { maxBytes: 320 * 1024 });
  return json({ context: await previewContext(getContext(), viewer, input) });
});
