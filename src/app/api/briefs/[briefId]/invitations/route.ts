/** POST /api/briefs/:id/invitations (briefInvitationInput) → 201 InvitationDTO — a house invites talent to a brief */
import { briefInvitationInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { inviteToBrief } from "@/server/services/briefs";

type Params = { params: Promise<{ briefId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  const input = await readJson(req, briefInvitationInput);
  return json(inviteToBrief(getContext(), viewer, briefId, input), 201);
});
