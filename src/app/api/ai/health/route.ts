/**
 * GET /api/ai/health → AiHealth: binary present + version, Codex login state (no model quota spent),
 * usage-limit reset time if known, queue, and latency measured from real runs. `?refresh=1` re-checks the
 * login immediately. Signed-in users only (it reveals operational details). OWNER: atelier-ai.
 */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { aiHealth } from "@/server/ai/service";

export const GET = aiRoute(async (request: Request) => {
  await requireViewer();
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  return json(await aiHealth(getContext(), { refreshLogin: refresh }));
});
