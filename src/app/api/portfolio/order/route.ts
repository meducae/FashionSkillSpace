/** POST /api/portfolio/order (reorderPortfolioInput) → 204 */
import { reorderPortfolioInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, readJson, route } from "@/server/http";
import { reorderPortfolio } from "@/server/services/portfolio";

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { itemIds } = await readJson(req, reorderPortfolioInput);
  reorderPortfolio(getContext(), viewer, itemIds);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
