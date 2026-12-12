/**
 * Private autosave of the viewer's working state for one lane.
 * GET → { draft: DraftDTO | null } · PUT (saveDraftInput) → { updatedAt } · DELETE → 204
 */
import { saveDraftInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { LIMITS } from "@/server/env";
import { discardDraft, getDraft, saveDraft } from "@/server/services/versions";

type Params = { params: Promise<{ designId: string; alternativeId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const viewer = await requireViewer();
  const { designId, alternativeId } = await ids(params);
  return json({ draft: getDraft(getContext(), viewer, designId, alternativeId) });
});

export const PUT = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { designId, alternativeId } = await ids(params);
  const input = await readJson(req, saveDraftInput, { maxBytes: LIMITS.stateBytes + 16 * 1024 });
  return json(saveDraft(getContext(), viewer, designId, alternativeId, input));
});

export const DELETE = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { designId, alternativeId } = await ids(params);
  discardDraft(getContext(), viewer, designId, alternativeId);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
