/** GET /api/projects/:id/invitations → InvitationDTO[] · POST (inviteMemberInput) → 201 InvitationDTO */
import { inviteMemberInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readProjectInvitations } from "@/server/read/projects";
import { found, ids } from "@/server/route-kit";
import { inviteToProject } from "@/server/services/projects";

type Params = { params: Promise<{ projectId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { projectId } = await ids(params);
  return json(found(readProjectInvitations(getContext(), await getViewer(), projectId), "project"));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const input = await readJson(req, inviteMemberInput);
  return json(inviteToProject(getContext(), viewer, projectId, input), 201);
});
