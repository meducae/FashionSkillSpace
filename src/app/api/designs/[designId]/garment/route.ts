/**
 * POST /api/designs/:designId/garment — "Update garment file" (D-020).
 * multipart: file (.glb/.gltf), alternativeId, parentVersionId (the lane head, else 409 version_conflict), note?
 * Needs design.version + asset.import. → 201 GarmentUpdateDTO (version is a full VersionDetail).
 */
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { LIMITS } from "@/server/env";
import { AppError } from "@/server/errors";
import { assertSameOrigin, json, parseId, readFormDataLimited, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { updateGarment } from "@/server/services/garment";

type Params = { params: Promise<{ designId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { designId } = await ids(params);
  const form = await readFormDataLimited(req, LIMITS.assetUploadBytes + 64 * 1024);
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("invalid_input", "expected a file field");
  const alternativeId = parseId(String(form.get("alternativeId") ?? ""));
  const parent = String(form.get("parentVersionId") ?? "");
  const note = String(form.get("note") ?? "").trim().slice(0, 2000);
  const result = await updateGarment(getContext(), viewer, {
    designId,
    alternativeId,
    parentVersionId: parent ? parseId(parent) : null,
    bytes: new Uint8Array(await file.arrayBuffer()),
    filename: file.name.slice(0, 200) || "garment.glb",
    note,
  });
  return json(result, 201);
});
