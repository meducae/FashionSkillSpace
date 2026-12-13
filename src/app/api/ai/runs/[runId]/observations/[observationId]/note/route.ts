/**
 * POST /api/ai/runs/:runId/observations/:observationId/note — pin a Creative Director observation as a note
 * on the garment (kind "ai", requested by the signed-in person). Body: { anchor?: AnnotationAnchor | null }
 * (placed by the person in the viewport; else approximated at the part). Idempotent. OWNER: atelier-ai.
 */
import { pinObservationSchema } from "@/features/ai/api-types";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { assertSameOrigin, json, parseId, readJson } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { pinObservation } from "@/server/ai/proposals";

export const POST = aiRoute(
  async (request: Request, { params }: { params: Promise<{ runId: string; observationId: string }> }) => {
    assertSameOrigin(request);
    const { runId, observationId } = await params;
    const viewer = await requireViewer();
    const input = await readJson(request, pinObservationSchema);
    const result = pinObservation(getContext(), viewer, parseId(runId), parseId(observationId), {
      anchor: input.anchor ? { ...input.anchor, accessoryId: input.anchor.accessoryId ?? null } : null,
    });
    return json(result, result.created ? 201 : 200);
  },
);
