/** GET /api/versions/compare?from=&to= → { from: VersionDetail, to: VersionDetail, changes: StateChange[] } */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { json, parseId, route } from "@/server/http";
import { readCompare } from "@/server/read/designs";
import { found } from "@/server/route-kit";

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const from = parseId(url.searchParams.get("from") ?? undefined);
  const to = parseId(url.searchParams.get("to") ?? undefined);
  return json(found(readCompare(getContext(), await getViewer(), from, to), "version"));
});
