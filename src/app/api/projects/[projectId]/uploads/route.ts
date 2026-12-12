/**
 * POST /api/projects/:id/uploads — raw body, Content-Type image/png | image/webp | image/jpeg (≤ 8 MB)
 *   → 201 { hash, width, height, contentType }. Use the hash in createVersion previews / attach previews.
 */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { LIMITS } from "@/server/env";
import { assertSameOrigin, json, readBodyLimited, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { uploadImage } from "@/server/services/assets";

type Params = { params: Promise<{ projectId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const bytes = await readBodyLimited(req, LIMITS.imageUploadBytes);
  return json(await uploadImage(getContext(), viewer, projectId, bytes), 201);
});
