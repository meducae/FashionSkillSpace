/**
 * GET /api/projects/:id/reviewers → ReviewerOptionDTO[]: who the viewer can ask for a review (members whose role
 * approves work; for a brief project, the issuing house's staff). Same rule as POST /api/designs/:id/reviews.
 * 401 signed out · 404 not visible · 403 without review.request.
 */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { found, ids } from "@/server/route-kit";
import { readReviewerOptions } from "@/server/read/projects";

type Params = { params: Promise<{ projectId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  return json(found(readReviewerOptions(getContext(), viewer, projectId), "project"));
});
