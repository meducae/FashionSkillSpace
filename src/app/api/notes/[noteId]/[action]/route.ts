/** POST /api/notes/:id/resolve | reopen → NoteDTO · PATCH /api/notes/:id/anchor (repinNoteInput) → NoteDTO (re-pin) */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { AppError } from "@/server/errors";
import { assertSameOrigin, json, parseId, route } from "@/server/http";
import { repinNoteInput } from "@/contracts/api";
import { readJson } from "@/server/http";
import { repinNote, setNoteResolved } from "@/server/services/collab";

type Params = { params: Promise<{ noteId: string; action: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { noteId, action } = await params;
  if (action !== "resolve" && action !== "reopen") throw new AppError("not_found", "unknown action");
  return json(setNoteResolved(getContext(), viewer, parseId(noteId), action === "resolve"));
});

export const PATCH = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { noteId, action } = await params;
  if (action !== "anchor") throw new AppError("not_found", "unknown action");
  const { anchor } = await readJson(req, repinNoteInput);
  return json(repinNote(getContext(), viewer, parseId(noteId), anchor));
});
