/** GET /api/me → { viewer: Viewer | null } · PATCH /api/me (updateProfileInput) → { viewer } */
import { updateProfileInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { updateProfile } from "@/server/services/projects";

export const GET = route(async () => json({ viewer: await getViewer() }));

export const PATCH = route(async (req: Request) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const input = await readJson(req, updateProfileInput);
  return json({ viewer: updateProfile(getContext(), viewer, input) });
});
