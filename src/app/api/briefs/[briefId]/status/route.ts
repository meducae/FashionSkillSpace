/** POST /api/briefs/:id/status (briefStatusInput: reviewing | closed) → BriefDTO */
import { briefStatusInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readBrief } from "@/server/read/briefs";
import { found, ids } from "@/server/route-kit";
import { setBriefStatus } from "@/server/services/briefs";

type Params = { params: Promise<{ briefId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  const { status } = await readJson(req, briefStatusInput);
  const ctx = getContext();
  setBriefStatus(ctx, viewer, briefId, status);
  return json(found(readBrief(ctx, viewer, briefId), "brief"));
});
