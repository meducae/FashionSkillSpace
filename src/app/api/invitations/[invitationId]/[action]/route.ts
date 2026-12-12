/** POST /api/invitations/:id/accept | decline | withdraw → InvitationDTO */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { AppError } from "@/server/errors";
import { assertSameOrigin, json, parseId, route } from "@/server/http";
import { respondToInvitation } from "@/server/services/projects";

type Params = { params: Promise<{ invitationId: string; action: string }> };
const ACTIONS = { accept: "accepted", decline: "declined", withdraw: "withdrawn" } as const;

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { invitationId, action } = await params;
  const response = ACTIONS[action as keyof typeof ACTIONS];
  if (!response) throw new AppError("not_found", "unknown action");
  return json(respondToInvitation(getContext(), viewer, parseId(invitationId), response));
});
