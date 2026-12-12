/**
 * POST /api/reviews/:id/decisions (decideReviewInput) → 201 { review: ReviewDTO, evidence: EvidenceDTO[] }
 * An approval records D-012 evidence for the credited contributors; the response lists exactly what was recorded.
 */
import { decideReviewInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readReview } from "@/server/read/designs";
import { ids } from "@/server/route-kit";
import { decideReview } from "@/server/services/collab";

type Params = { params: Promise<{ reviewId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { reviewId } = await ids(params);
  const input = await readJson(req, decideReviewInput);
  const ctx = getContext();
  decideReview(ctx, viewer, reviewId, input);
  return json(readReview(ctx, viewer, reviewId), 201);
});
