/** POST /api/versions/:id/previews (attachPreviewsInput — hashes from /uploads) → VersionSummary */
import { attachPreviewsInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { attachPreviews } from "@/server/services/versions";

type Params = { params: Promise<{ versionId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { versionId } = await ids(params);
  const { previews } = await readJson(req, attachPreviewsInput);
  return json(attachPreviews(getContext(), viewer, versionId, previews));
});
