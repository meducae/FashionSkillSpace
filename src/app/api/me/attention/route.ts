/** GET /api/me/attention → AttentionDTO (Studio "Needs your attention"; empty lists when signed out). */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, route } from "@/server/http";
import { readAttention } from "@/server/read/projects";

export const GET = route(async () => json(readAttention(getContext(), await getViewer())));
