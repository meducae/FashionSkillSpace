/** POST /api/alternatives/:id/adopt (adoptAlternativeInput) → 201 VersionSummary (new line version, origin "adopt") */
import { adoptAlternativeInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { adoptAlternative } from "@/server/services/versions";

type Params = { params: Promise<{ alternativeId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { alternativeId } = await ids(params);
  const input = await readJson(req, adoptAlternativeInput);
  return json(await adoptAlternative(getContext(), viewer, alternativeId, input), 201);
});
