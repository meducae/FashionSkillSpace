/** PATCH /api/portfolio/:id (updatePortfolioInput) → PortfolioItemDTO · DELETE → 204 (unpublish) */
import { updatePortfolioInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { unpublishPortfolioItem, updatePortfolioItem } from "@/server/services/portfolio";

type Params = { params: Promise<{ itemId: string }> };

export const PATCH = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { itemId } = await ids(params);
  return json(updatePortfolioItem(getContext(), viewer, itemId, await readJson(req, updatePortfolioInput)));
});

export const DELETE = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { itemId } = await ids(params);
  unpublishPortfolioItem(getContext(), viewer, itemId);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
