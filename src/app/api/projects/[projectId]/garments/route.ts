/**
 * POST /api/projects/:id/garments (createGarmentDesignInput) → 201 CreatedGarmentDesign: "Create a design" (D-023).
 * The spec is built into a GLB by src/garment, stored through the asset pipeline (reused for the same spec in the same
 * project), and becomes the piece's V1 = { base, garment: spec, parts: look by region → part id, accessories,
 * presentation }, crediting the creator with create.creditDesign in their language.
 * 400 invalid_input (schema; or { field: "look.parts", regions } for parts this spec does not make) · 422 garment_incompatible { issues } ·
 * 422 reference_invalid (fabrics, accessories) · 429 rate_limited + Retry-After (30 new bases per 10 min per person, shared; reuse is free) · 403 forbidden (needs design.create) · 404 · 500 garment_build_failed.
 */
import { getTranslations } from "next-intl/server";
import { createGarmentDesignInput } from "@/contracts/garment-api";
import { buildGarmentGlb } from "@/garment";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { ids } from "@/server/route-kit";
import { createGarmentDesign } from "@/server/services/garments";

type Params = { params: Promise<{ projectId: string }> };

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const input = await readJson(req, createGarmentDesignInput);
  const made = await createGarmentDesign(getContext(), viewer, projectId, input, {
    build: buildGarmentGlb,
    contribution: await designCredit(),
  });
  return json(made, 201);
});

/** The creator's V1 credit in their language (cookie ATELIER_LOCALE → Accept-Language); English if unavailable. */
async function designCredit(): Promise<string | undefined> {
  try {
    const text = (await getTranslations("create"))("creditDesign");
    return text && text !== "create.creditDesign" ? text : undefined;
  } catch {
    return undefined;
  }
}
