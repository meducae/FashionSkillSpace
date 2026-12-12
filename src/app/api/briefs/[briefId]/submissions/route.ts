/**
 * GET  /api/briefs/:id/submissions → SubmissionDTO[] (house: all; a team: its own)
 * POST /api/briefs/:id/submissions (submitToBriefInput) → 201 SubmissionDTO
 *      Submitting shares a private project with the brief's house (visibility → "brief").
 */
import { submitToBriefInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { readSubmissions } from "@/server/read/briefs";
import { found, ids } from "@/server/route-kit";
import { submitToBrief } from "@/server/services/briefs";

type Params = { params: Promise<{ briefId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { briefId } = await ids(params);
  return json(found(readSubmissions(getContext(), await getViewer(), briefId), "brief"));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  const input = await readJson(req, submitToBriefInput);
  return json(submitToBrief(getContext(), viewer, briefId, input), 201);
});
