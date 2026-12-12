/** POST /api/notes/:id/resolve | reopen → NoteDTO */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { AppError } from "@/server/errors";
import { assertSameOrigin, json, parseId, route } from "@/server/http";
import { setNoteResolved } from "@/server/services/collab";

type Params = { params: Promise<{ noteId: string; action: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { noteId, action } = await params;
  if (action !== "resolve" && action !== "reopen") throw new AppError("not_found", "unknown action");
  return json(setNoteResolved(getContext(), viewer, parseId(noteId), action === "resolve"));
});
