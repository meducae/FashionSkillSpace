/** POST /api/alternatives/:id/archive → AlternativeSummary */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { archiveAlternative } from "@/server/services/versions";

type Params = { params: Promise<{ alternativeId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { alternativeId } = await ids(params);
  return json(archiveAlternative(getContext(), viewer, alternativeId));
});
