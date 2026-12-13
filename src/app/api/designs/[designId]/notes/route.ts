/** GET /api/designs/:id/notes → NoteDTO[] (threads) · POST (createNoteInput) → 201 NoteDTO */
import { createNoteInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { found, ids } from "@/server/route-kit";
import { readDesignNotes } from "@/server/read/designs";
import { createNote } from "@/server/services/collab";

type Params = { params: Promise<{ designId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { designId } = await ids(params);
  return json(found(readDesignNotes(getContext(), await getViewer(), designId), "design"));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { designId } = await ids(params);
  const input = await readJson(req, createNoteInput);
  return json(createNote(getContext(), viewer, { designId, ...input }), 201);
});
