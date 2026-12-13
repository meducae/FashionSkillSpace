/** POST /api/portfolio (publishPortfolioInput) → 201 PortfolioItemDTO — subject to the IP rule (errors portfolio_*) */
import { publishPortfolioInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { publishPortfolioItem } from "@/server/services/portfolio";

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const input = await readJson(req, publishPortfolioInput);
  return json(publishPortfolioItem(getContext(), viewer, input), 201);
});
