/** POST /api/briefs/:id/publish (publishBriefInput: the human-edited ProjectPlan) → BriefDTO (status open) */
import { publishBriefInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readBrief } from "@/server/read/briefs";
import { found, ids } from "@/server/route-kit";
import { publishBrief } from "@/server/services/briefs";

type Params = { params: Promise<{ briefId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  const input = await readJson(req, publishBriefInput);
  const ctx = getContext();
  publishBrief(ctx, viewer, briefId, input);
  return json(found(readBrief(ctx, viewer, briefId), "brief"));
});
