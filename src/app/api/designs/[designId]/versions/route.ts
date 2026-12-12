/**
 * GET  /api/designs/:id/versions → VersionSummary[] (all lanes, oldest → newest)
 * POST /api/designs/:id/versions (createVersionInput) → 201 VersionSummary
 *      409 version_conflict { details: { headVersionId, head: VersionSummary | null } } when the lane moved.
 */
import { createVersionInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { found, ids } from "@/server/route-kit";
import { LIMITS } from "@/server/env";
import { readDesignVersions } from "@/server/read/designs";
import { createVersion } from "@/server/services/versions";

type Params = { params: Promise<{ designId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { designId } = await ids(params);
  return json(found(readDesignVersions(getContext(), await getViewer(), designId), "design"));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { designId } = await ids(params);
  const input = await readJson(req, createVersionInput, { maxBytes: LIMITS.stateBytes + 64 * 1024 });
  const version = await createVersion(getContext(), viewer, {
    designId,
    alternativeId: input.alternativeId,
    parentVersionId: input.parentVersionId,
    state: input.state,
    note: input.note,
    credits: input.credits,
    previews: input.previews,
    origin: "manual",
  });
  return json(version, 201);
});
