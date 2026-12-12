/** GET /api/projects → ProjectSummary[] (mine) · POST /api/projects (createProjectInput) → 201 ProjectDetail */
import { createProjectInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readMyProjects, readProjectDetail } from "@/server/read/projects";
import { createProject } from "@/server/services/projects";

export const GET = route(async () => json(readMyProjects(getContext(), await getViewer())));

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const input = await readJson(req, createProjectInput);
  const ctx = getContext();
  const { projectId } = createProject(ctx, viewer, input);
  return json(readProjectDetail(ctx, viewer, projectId), 201);
});
