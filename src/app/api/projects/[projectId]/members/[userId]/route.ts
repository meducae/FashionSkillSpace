/** PATCH /api/projects/:id/members/:userId (updateMemberInput) → 204 · DELETE → 204 (leave / remove) */
import { updateMemberInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { removeMember, updateMemberRoles } from "@/server/services/projects";

type Params = { params: Promise<{ projectId: string; userId: string }> };
const noContent = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export const PATCH = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId, userId } = await ids(params);
  const { roles } = await readJson(req, updateMemberInput);
  updateMemberRoles(getContext(), viewer, projectId, userId, roles);
  return noContent();
});

export const DELETE = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId, userId } = await ids(params);
  removeMember(getContext(), viewer, projectId, userId);
  return noContent();
});
