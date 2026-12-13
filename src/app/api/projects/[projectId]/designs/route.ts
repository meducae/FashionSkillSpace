/**
 * GET /api/projects/:id/designs → DesignSummary[]
 * POST (createDesignInput) → 201 DesignDetail with V1 "import": the template default, or exactly `state` when the
 * garment builder sends its configured garment (422 state_invalid / reference_invalid, 413 state_too_large,
 * 403 capability_field).
 */
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { createDesignInput } from "@/contracts/api";
import { getViewer, requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, readJson, route } from "@/server/http";
import { found, ids } from "@/server/route-kit";
import { readDesign, readProjectDesigns } from "@/server/read/designs";
import { createDesign } from "@/server/services/versions";

type Params = { params: Promise<{ projectId: string }> };

// The state is validated by the service, so a malformed one answers 422 state_invalid with its issue paths.
const createDesignRequest = createDesignInput.extend({ state: z.unknown().optional() }).strict();

export const GET = route(async (_req: Request, { params }: Params) => {
  const { projectId } = await ids(params);
  return json(found(readProjectDesigns(getContext(), await getViewer(), projectId), "project"));
});

export const POST = route(async (req: Request, { params }: Params) => {
  assertSameOrigin(req);
  const viewer = await requireViewer();
  const { projectId } = await ids(params);
  const input = await readJson(req, createDesignRequest);
  const ctx = getContext();
  const builderContribution = input.state === undefined ? undefined : await builderCredit();
  const { designId } = await createDesign(ctx, viewer, projectId, input, { builderContribution });
  return json(readDesign(ctx, viewer, designId), 201);
});

/** The creator's V1 credit in their language (cookie ATELIER_LOCALE → Accept-Language); English if unavailable. */
async function builderCredit(): Promise<string | undefined> {
  try {
    const text = (await getTranslations("create"))("credit");
    // The i18n fallback answers the key path for a missing message: never store that as someone's contribution.
    return text && text !== "create.credit" ? text : undefined;
  } catch {
    return undefined;
  }
}
