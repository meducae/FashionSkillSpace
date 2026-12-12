/** GET /api/designs/:id → DesignDetail (summary + base AssetDTO with manifest + referenced assets + viewerCapabilities) */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readDesign } from "@/server/read/designs";
import { found, ids } from "@/server/route-kit";

type Params = { params: Promise<{ designId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { designId } = await ids(params);
  return json(found(readDesign(getContext(), await getViewer(), designId), "design"));
});
