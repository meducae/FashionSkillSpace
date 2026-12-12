/** POST /api/designs/:id/alternatives (createAlternativeInput) → 201 AlternativeSummary */
import { createAlternativeInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { createAlternative } from "@/server/services/versions";

type Params = { params: Promise<{ designId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { designId } = await ids(params);
  const input = await readJson(req, createAlternativeInput);
  return json(createAlternative(getContext(), viewer, designId, input), 201);
});
