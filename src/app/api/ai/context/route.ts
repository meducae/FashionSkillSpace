/**
 * POST /api/ai/context — what the AI WOULD see for a run request, summarised as chips (no model call, nothing
 * stored). Same body as POST /api/ai/runs. Lets the panels show "exactly what the AI sees" before a person
 * spends a run. POST because change-note requests carry a design state. OWNER: atelier-ai.
 */
import { aiRunRequestSchema } from "@/features/ai/api-types";
import { takeRateLimit } from "@/server/auth/rate-limit";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { AppError } from "@/server/errors";
import { assertSameOrigin, json, readJson } from "@/server/http";
import { aiRoute, uiLocale } from "@/server/ai/http";
import { previewContext } from "@/server/ai/service";

/** Previews are cheap but not free (DB reads, catalog, evidence): 40 per minute per person is far above UI needs. */
const PREVIEWS_PER_MINUTE = 40;

export const POST = aiRoute(async (request: Request) => {
  assertSameOrigin(request);
  const viewer = await requireViewer();
  const limit = takeRateLimit(`ai-context:${viewer.id}`, PREVIEWS_PER_MINUTE, 60_000);
  if (!limit.ok) throw new AppError("rate_limited", "too many context previews", { retryAfterSeconds: limit.retryAfterSeconds });
  const input = await readJson(request, aiRunRequestSchema, { maxBytes: 320 * 1024 });
  return json({ context: await previewContext(getContext(), viewer, input, { locale: await uiLocale() }) });
});
