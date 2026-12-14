/**
 * POST /api/ai/references — a designer's reference image (sketch/photo) for an AI garment proposal, before any
 * project exists. Raw body, Content-Type image/png | image/jpeg | image/webp (≤ the platform's image upload limit).
 * Same-origin, signed-in, rate-limited. Re-encoded to ≤ 1024 px PNG with no metadata; stored person-scoped (never
 * public). 201 → { hash, width, height }; pass the hash as `referenceHash` in a garment_proposal run. OWNER: atelier-ai.
 */
import { takeRateLimit } from "@/server/auth/rate-limit";
import { requireViewer } from "@/server/auth/viewer";
import { getContext } from "@/server/context";
import { LIMITS } from "@/server/env";
import { AppError } from "@/server/errors";
import { assertSameOrigin, json, readBodyLimited } from "@/server/http";
import { aiRoute } from "@/server/ai/http";
import { storeReferenceImage } from "@/server/ai/references";

const UPLOADS_PER_MINUTE = 12;

export const POST = aiRoute(async (request: Request) => {
  assertSameOrigin(request);
  const viewer = await requireViewer();
  const limit = takeRateLimit(`ai-reference:${viewer.id}`, UPLOADS_PER_MINUTE, 60_000);
  if (!limit.ok) throw new AppError("rate_limited", "too many reference uploads", { retryAfterSeconds: limit.retryAfterSeconds });
  const bytes = await readBodyLimited(request, LIMITS.imageUploadBytes);
  return json(await storeReferenceImage(getContext(), viewer, bytes), 201);
});
