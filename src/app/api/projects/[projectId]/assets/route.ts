/**
 * GET  /api/projects/:id/assets → AssetDTO[]
 * POST /api/projects/:id/assets multipart { file: .glb|.gltf, kind: garment|accessory|mannequin, name? } → 201 AssetDTO
 *      Pipeline errors: 4xx ApiError asset_* with details.pipelineCode (messages/<locale>/errors.json).
 */
import { ASSET_KINDS, type AssetKind } from "@/contracts/asset";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { LIMITS } from "@/server/env";
import { AppError } from "@/server/errors";
import { assertSameOrigin, json, readFormDataLimited, route } from "@/server/http";
import { readProjectAssets } from "@/server/read/designs";
import { found, ids } from "@/server/route-kit";
import { uploadAsset } from "@/server/services/assets";

type Params = { params: Promise<{ projectId: string }> };

export const GET = route(async (_req: Request, { params }: Params) => {
  const { projectId } = await ids(params);
  return json(found(readProjectAssets(getContext(), await getViewer(), projectId), "project"));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  // Multipart overhead allowance on top of the file limit.
  const form = await readFormDataLimited(req, LIMITS.assetUploadBytes + 64 * 1024);
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("invalid_input", "expected a file field");
  const kind = String(form.get("kind") ?? "garment") as AssetKind;
  if (!ASSET_KINDS.includes(kind)) throw new AppError("asset_kind_invalid", "kind must be garment, accessory or mannequin");
  const name = String(form.get("name") ?? "").slice(0, 120);
  const category = String(form.get("category") ?? "").slice(0, 40);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const asset = await uploadAsset(getContext(), viewer, projectId, {
    bytes,
    filename: file.name.slice(0, 200) || "upload.glb",
    kind,
    name: name || file.name.replace(/\.(glb|gltf)$/i, ""),
    category,
  });
  return json(asset, 201);
});
