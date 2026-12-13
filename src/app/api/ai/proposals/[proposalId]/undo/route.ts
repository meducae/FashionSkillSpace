/**
 * POST /api/ai/proposals/:proposalId/undo — undo an applied AI suggestion: the reviewed version is restored as a NEW
 * version on the same line (origin "restore", parent = the applied version; history keeps both). Requires
 * design.version. Body: { note } (the design note of the restore, written in the person's language by the client).
 * 201 → { proposal, version }. 409 proposal_stale when the line moved on since the suggestion was applied.
 * OWNER: atelier-ai.
 */
import { undoProposalSchema } from "@/features/ai/api-types";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseId, readJson } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { undoProposal } from "@/server/ai/proposals";

export const POST = aiRoute(async (request: Request, { params }: { params: Promise<{ proposalId: string }> }) => {
  assertSameOrigin(request);
  const { proposalId } = await params;
  const viewer = await requireViewer();
  const input = await readJson(request, undoProposalSchema);
  return json(await undoProposal(getContext(), viewer, parseId(proposalId), input), 201);
});
