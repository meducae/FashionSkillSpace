/** PATCH /api/tasks/:id (updateTaskInput) → 204 */
import { updateTaskInput } from "@/contracts/api";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { updateTask } from "@/server/services/projects";

type Params = { params: Promise<{ taskId: string }> };

export const PATCH = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { taskId } = await ids(params);
  updateTask(getContext(), viewer, taskId, await readJson(req, updateTaskInput));
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
