/** GET /api/evidence/:id → EvidenceDTO (redacted when its project is not visible to the viewer) */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readEvidence } from "@/server/read/skills";
import { found, ids } from "@/server/route-kit";

type Params = { params: Promise<{ evidenceId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { evidenceId } = await ids(params);
  return json(found(readEvidence(getContext(), await getViewer(), evidenceId), "evidence"));
});
