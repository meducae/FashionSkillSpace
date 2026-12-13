/**
 * GET  /api/briefs?status=open&status=reviewing&brandId=&role=&limit= → BriefDTO[] (drafts only for their house)
 * POST /api/briefs (briefDraftInput) → 201 BriefDTO (draft)
 */
import { z } from "zod";
import { briefDraftInput, idSchema, roleSchema } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseQuery, readJson, route } from "@/server/http";
import { readBrief, readBriefs } from "@/server/read/briefs";
import { createBriefDraft } from "@/server/services/briefs";

const list = <T extends z.ZodType>(item: T) => z.union([item, z.array(item)]).transform((v) => (Array.isArray(v) ? v : [v]));
const query = z.object({
  status: list(z.enum(["draft", "open", "reviewing", "closed"])).optional(),
  brandId: list(idSchema).optional(),
  role: roleSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const GET = route(async (req: Request) => {
  const q = parseQuery(req, query);
  return json(readBriefs(getContext(), await getViewer(), { status: q.status, brandIds: q.brandId, role: q.role, limit: q.limit }));
});

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const input = await readJson(req, briefDraftInput);
  const ctx = getContext();
  const { briefId } = createBriefDraft(ctx, viewer, input);
  return json(readBrief(ctx, viewer, briefId), 201);
});
