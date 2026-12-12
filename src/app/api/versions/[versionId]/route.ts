/** GET /api/versions/:id → VersionDetail (state, deterministic changes vs parent, integrity re-verified) */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readVersion } from "@/server/read/designs";
import { found, ids } from "@/server/route-kit";

type Params = { params: Promise<{ versionId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { versionId } = await ids(params);
  return json(found(readVersion(getContext(), await getViewer(), versionId), "version"));
});
