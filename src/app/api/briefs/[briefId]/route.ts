/** GET /api/briefs/:id → BriefDTO · PATCH (updateBriefInput, drafts only) → BriefDTO */
import { updateBriefInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readBrief } from "@/server/read/briefs";
import { found, ids } from "@/server/route-kit";
import { updateBriefDraft } from "@/server/services/briefs";

type Params = { params: Promise<{ briefId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { briefId } = await ids(params);
  return json(found(readBrief(getContext(), await getViewer(), briefId), "brief"));
});

export const PATCH = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  const input = await readJson(req, updateBriefInput);
  const ctx = getContext();
  updateBriefDraft(ctx, viewer, briefId, input);
  return json(found(readBrief(ctx, viewer, briefId), "brief"));
});
