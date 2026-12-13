/** GET /api/reviews/:id → { review: ReviewDTO, evidence: EvidenceDTO[] } */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readReview } from "@/server/read/designs";
import { found, ids } from "@/server/route-kit";

type Params = { params: Promise<{ reviewId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { reviewId } = await ids(params);
  return json(found(readReview(getContext(), await getViewer(), reviewId), "review"));
});
