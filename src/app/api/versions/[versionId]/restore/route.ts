/** POST /api/versions/:id/restore (restoreVersionInput) → 201 VersionSummary (a NEW version, origin "restore") */
import { restoreVersionInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { restoreVersion } from "@/server/services/versions";

type Params = { params: Promise<{ versionId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { versionId } = await ids(params);
  const input = await readJson(req, restoreVersionInput);
  return json(await restoreVersion(getContext(), viewer, versionId, input), 201);
});
