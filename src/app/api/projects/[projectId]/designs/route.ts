/** GET /api/projects/:id/designs → DesignSummary[] · POST (createDesignInput) → 201 DesignDetail (with V1 "import") */
import { createDesignInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { found, ids } from "@/server/route-kit";
import { readDesign, readProjectDesigns } from "@/server/read/designs";
import { createDesign } from "@/server/services/versions";

type Params = { params: Promise<{ projectId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { projectId } = await ids(params);
  return json(found(readProjectDesigns(getContext(), await getViewer(), projectId), "project"));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const input = await readJson(req, createDesignInput);
  const ctx = getContext();
  const { designId } = await createDesign(ctx, viewer, projectId, input);
  return json(readDesign(ctx, viewer, designId), 201);
});
