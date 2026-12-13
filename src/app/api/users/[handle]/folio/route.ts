/** GET /api/users/:handle/folio → FolioDTO */
import { getViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { AppError } from "@/server/errors";
import { json, route } from "@/server/http";
import { readFolio } from "@/server/read/skills";
import { found } from "@/server/route-kit";
import { HANDLE_RE } from "@/contracts/api";

type Params = { params: Promise<{ handle: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { handle } = await params;
  if (!HANDLE_RE.test(handle.toLowerCase())) throw new AppError("invalid_id", "malformed handle");
  return json(found(readFolio(getContext(), await getViewer(), handle), "person"));
});
