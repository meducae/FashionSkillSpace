/**
 * GET /api/projects[?can=cap,cap] → ProjectSummary[] (mine; with `can`, only where I hold every listed capability,
 * e.g. the garment builder's `can=design.create,design.edit`) · POST /api/projects (createProjectInput) → 201 ProjectDetail
 */
import { createProjectInput, myProjectsQuery } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseQuery, readJson, route } from "@/server/http";
import { readMyProjects, readProjectDetail } from "@/server/read/projects";
import { createProject } from "@/server/services/projects";

export const GET = route(async (req: Request) => {
  const { can } = parseQuery(req, myProjectsQuery);
  return json(readMyProjects(getContext(), await getViewer(), { can }));
});

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const input = await readJson(req, createProjectInput);
  const ctx = getContext();
  const { projectId } = createProject(ctx, viewer, input);
  return json(readProjectDetail(ctx, viewer, projectId), 201);
});
