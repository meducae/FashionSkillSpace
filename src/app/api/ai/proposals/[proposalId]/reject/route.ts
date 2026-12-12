/** POST /api/ai/proposals/:proposalId/reject — record a human rejection. Body: { reason?: string }. OWNER: atelier-ai. */
import { rejectProposalSchema } from "@/features/ai/api-types";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseId, readJson } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { rejectProposal } from "@/server/ai/proposals";

export const POST = aiRoute(async (request: Request, { params }: { params: Promise<{ proposalId: string }> }) => {
  assertSameOrigin(request);
  const { proposalId } = await params;
  const viewer = await requireViewer();
  const input = await readJson(request, rejectProposalSchema);
  return json({ proposal: rejectProposal(getContext(), viewer, parseId(proposalId), input) });
});
