/**
 * POST /api/ai/proposals/:proposalId/accept — the signed-in person accepts an AI proposal: a new version is
 * created through the platform (origin "ai_proposal", aiRunId, authored and credited to this person).
 * Body: { note?: string } (the design note; defaults to the proposal's title + rationale). 201 →
 * { proposal, version }. 409 proposal_stale when the line moved since the review. OWNER: atelier-ai.
 */
import { acceptProposalSchema } from "@/features/ai/api-types";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseId, readJson } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { acceptProposal } from "@/server/ai/proposals";

export const POST = aiRoute(async (request: Request, { params }: { params: Promise<{ proposalId: string }> }) => {
  assertSameOrigin(request);
  const { proposalId } = await params;
  const viewer = await requireViewer();
  const input = await readJson(request, acceptProposalSchema);
  return json(await acceptProposal(getContext(), viewer, parseId(proposalId), input), 201);
});
