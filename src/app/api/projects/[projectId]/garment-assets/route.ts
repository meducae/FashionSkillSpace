/**
 * POST /api/projects/:id/garment-assets (buildGarmentAssetInput: spec, designId?) → GarmentAssetDTO { asset, regions }: the generated
 * base for a changed spec (studio "Edit design", D-023). Built once per spec per project and reused after that.
 * The client then sets state.base + state.garment, carries part overrides by region name and saves a version.
 * 400 invalid_input · 422 garment_incompatible { issues } · 429 rate_limited + Retry-After (30 new bases per 10 min per person, shared; reuse is free) · 403 forbidden (needs design.edit) · 404 · 500 garment_build_failed.
 */
import { buildGarmentAssetInput } from "@/contracts/garment-api";
import { buildGarmentGlb } from "@/garment";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { buildGarmentAsset } from "@/server/services/garments";

type Params = { params: Promise<{ projectId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const { spec, designId } = await readJson(req, buildGarmentAssetInput);
  // designId (the piece being edited, optional) names a new base "<title> · V<next>"; 404 unless it is in this project.
  return json(await buildGarmentAsset(getContext(), viewer, projectId, spec, { build: buildGarmentGlb, designId }));
});
