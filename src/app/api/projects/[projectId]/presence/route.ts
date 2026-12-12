/** POST /api/projects/:id/presence (presenceInput {designId, versionId}) → 204 — where a member is in the project */
import { presenceInput } from "@/contracts/api";
import { loadSubject, requireProject } from "@/server/authz";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, readJson, route } from "@/server/http";
import { movePresence } from "@/server/realtime/bus";
import { ids } from "@/server/route-kit";

type Params = { params: Promise<{ projectId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const location = await readJson(req, presenceInput);
  const ctx = getContext();
  requireProject(ctx.db, loadSubject(ctx.db, viewer), projectId, "project.view");
  movePresence(projectId, viewer.id, location.designId || location.versionId ? location : null);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
