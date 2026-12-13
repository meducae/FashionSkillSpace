/** GET /api/projects/:id/line → VersionDetail[] — every piece's line head with its state (the line board, D-013). */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readLineHeads } from "@/server/read/designs";
import { found, ids } from "@/server/route-kit";

type Params = { params: Promise<{ projectId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { projectId } = await ids(params);
  return json(found(readLineHeads(getContext(), await getViewer(), projectId), "project"));
});
