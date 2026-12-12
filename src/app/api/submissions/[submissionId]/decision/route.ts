/**
 * POST /api/submissions/:id/decision (decideSubmissionInput) → { submission: SubmissionDTO, evidenceIds: string[] }
 * Shortlist / select records brief_selection evidence for the team (D-012).
 */
import { decideSubmissionInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { decideSubmission } from "@/server/services/briefs";

type Params = { params: Promise<{ submissionId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { submissionId } = await ids(params);
  const input = await readJson(req, decideSubmissionInput);
  return json(decideSubmission(getContext(), viewer, submissionId, input));
});
