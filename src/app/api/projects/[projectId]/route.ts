/** GET /api/projects/:id → ProjectDetail · PATCH (updateProjectInput) → ProjectDetail */
import { updateProjectInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readProjectDetail } from "@/server/read/projects";
import { found, ids } from "@/server/route-kit";
import { updateProject } from "@/server/services/projects";

type Params = { params: Promise<{ projectId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { projectId } = await ids(params);
  return json(found(readProjectDetail(getContext(), await getViewer(), projectId), "project"));
});

export const PATCH = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const input = await readJson(req, updateProjectInput);
  const ctx = getContext();
  updateProject(ctx, viewer, projectId, input);
  return json(found(readProjectDetail(ctx, viewer, projectId), "project"));
});
