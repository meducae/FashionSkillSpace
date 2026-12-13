/** GET /api/briefs/:id/teams → { projects: ProjectSummary[] (visible), hiddenCount } */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readBriefTeams } from "@/server/read/briefs";
import { found, ids } from "@/server/route-kit";

type Params = { params: Promise<{ briefId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { briefId } = await ids(params);
  return json(found(readBriefTeams(getContext(), await getViewer(), briefId), "brief"));
});
