/**
 * House only. GET → ShortlistEntryDTO[] · POST (shortlistAddInput) → 201 ShortlistEntryDTO
 * DELETE ?userId= → 204
 */
import { shortlistAddInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseId, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { addToShortlist, removeFromShortlist, shortlistFor } from "@/server/services/briefs";

type Params = { params: Promise<{ briefId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  return json(shortlistFor(getContext(), viewer, briefId));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  const input = await readJson(req, shortlistAddInput);
  return json(addToShortlist(getContext(), viewer, briefId, input), 201);
});

export const DELETE = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { briefId } = await ids(params);
  const userId = parseId(new URL(req.url).searchParams.get("userId") ?? undefined);
  removeFromShortlist(getContext(), viewer, briefId, userId);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
