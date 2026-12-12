/** GET /api/users/search?q=&role=&limit= → UserSummary[] (signed-in only; for invitations) */
import { z } from "zod";
import { roleSchema } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, parseQuery, route } from "@/server/http";
import { takeRateLimit } from "@/server/auth/rate-limit";
import { AppError } from "@/server/errors";
import { readUserSearch } from "@/server/read/skills";

const query = z.object({
  q: z.string().trim().max(80).optional(),
  role: roleSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const GET = route(async (req: Request) => {
  const viewer = await requireViewer();
  const limit = takeRateLimit(`search:${viewer.id}`, 120, 60_000);
  if (!limit.ok) throw new AppError("rate_limited", "too many searches", { retryAfterSeconds: limit.retryAfterSeconds });
  return json(readUserSearch(getContext(), viewer, parseQuery(req, query)));
});
