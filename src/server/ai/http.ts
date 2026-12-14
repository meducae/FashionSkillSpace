/**
 * Route wrapper for /api/ai/**: the platform's route() semantics plus typed AI errors, in the same ApiError
 * body shape ({ error: { code, message, details } }). UI text: messages/<locale>/ai.json → errors.<code>.
 * OWNER: atelier-ai.
 */
import "server-only";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/contracts/domain";
import { isLocale } from "@/i18n/config";
import { apiError, errorResponse } from "@/server/http";
import { AiError, type AiErrorCode } from "./errors";

export const AI_ERROR_STATUS: Record<AiErrorCode, number> = {
  ai_disabled: 503,
  codex_missing: 503,
  auth_required: 503,
  usage_limited: 503,
  rate_limited: 429,
  network: 503,
  timeout: 504,
  cancelled: 409,
  schema_invalid: 502,
  codex_failed: 502,
  context_unavailable: 422,
  invalid_input: 400,
  forbidden: 403,
  not_found: 404,
  proposal_stale: 409,
  proposal_decided: 409,
  interrupted: 500,
  too_many_runs: 429,
  queue_full: 503,
  tool_blocked: 502,
  internal: 500,
};

export function aiErrorResponse(err: unknown): Response {
  if (err instanceof AiError) {
    const details: Record<string, unknown> = {};
    if (err.retryAt) details.retryAt = err.retryAt;
    const response = apiError(err.code, err.message, Object.keys(details).length ? details : undefined, AI_ERROR_STATUS[err.code]);
    if (err.retryAt) {
      const seconds = Math.max(1, Math.ceil((Date.parse(err.retryAt) - Date.now()) / 1000));
      response.headers.set("Retry-After", String(seconds));
    }
    return response;
  }
  return errorResponse(err);
}

function isNextControlFlow(err: unknown): boolean {
  const digest = (err as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_");
}

export function aiRoute<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (err) {
      if (isNextControlFlow(err)) throw err;
      return aiErrorResponse(err);
    }
  };
}

/**
 * The language the person is reading right now (next-intl's request locale: the ATELIER_LOCALE cookie, else
 * Accept-Language). AI answers follow the UI, not the stored profile preference.
 */
export async function uiLocale(): Promise<Locale | undefined> {
  const locale = await getLocale();
  return isLocale(locale) ? locale : undefined;
}
