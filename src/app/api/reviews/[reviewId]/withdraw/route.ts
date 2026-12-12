/** POST /api/reviews/:id/withdraw → ReviewDTO */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { withdrawReview } from "@/server/services/collab";

type Params = { params: Promise<{ reviewId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { reviewId } = await ids(params);
  return json(withdrawReview(getContext(), viewer, reviewId));
});
