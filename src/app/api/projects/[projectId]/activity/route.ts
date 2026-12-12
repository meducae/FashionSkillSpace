/** GET /api/projects/:id/activity?limit= → ActivityDTO[] */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readProjectActivity } from "@/server/read/projects";
import { found, ids } from "@/server/route-kit";

type Params = { params: Promise<{ projectId: string }> };

export const GET = route(async (req: Request, { params }: Params) => {
  const { projectId } = await ids(params);
  const limit = Number(new URL(req.url).searchParams.get("limit") ?? "50") || 50;
  return json(found(readProjectActivity(getContext(), await getViewer(), projectId, limit), "project"));
});
