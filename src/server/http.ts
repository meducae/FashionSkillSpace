/**
 * Route-handler helpers shared by every /api/** handler (platform and AI). OWNER: atelier-platform.
 *
 *   export const POST = route(async (request, { params }) => {
 *     assertSameOrigin(request);                      // every mutation
 *     const viewer = await requireViewer();           // src/server/auth/viewer.ts
 *     const input = await readJson(request, schema);  // zod schema from src/contracts/api.ts
 *     return json(await service(getContext(), viewer, input), 201);
 *   });
 *
 * Errors: throw AppError(code) anywhere; route() turns it into { error: { code, message, details? } } with the
 * mapped status. Unknown errors become 500 "internal" without leaking internals.
 */
import { z } from "zod";
import { AppError, ERROR_STATUS, type ErrorCode } from "./errors";
import { extraAllowedOrigins, LIMITS } from "./env";

const NO_STORE = { "Cache-Control": "no-store" };

export function json(data: unknown, init?: number | ResponseInit): Response {
  const base: ResponseInit = typeof init === "number" ? { status: init } : (init ?? {});
  const headers = new Headers(base.headers);
  for (const [k, v] of Object.entries(NO_STORE)) if (!headers.has(k)) headers.set(k, v);
  return Response.json(data, { ...base, headers });
}

export function apiError(code: string, message: string, details?: unknown, status?: number): Response {
  const resolved = status ?? (ERROR_STATUS as Record<string, number>)[code] ?? 400;
  const body = { error: details === undefined ? { code, message } : { code, message, details } };
  const headers: Record<string, string> = { ...NO_STORE };
  if (resolved === 429 && details && typeof details === "object" && "retryAfterSeconds" in details)
    headers["Retry-After"] = String((details as { retryAfterSeconds: number }).retryAfterSeconds);
  return Response.json(body, { status: resolved, headers });
}

function isNextControlFlow(err: unknown): boolean {
  const digest = (err as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_");
}

export function errorResponse(err: unknown): Response {
  if (err instanceof AppError) return apiError(err.code, err.message, err.details, err.status);
  if (err instanceof z.ZodError) return apiError("invalid_input", "invalid input", zodIssues(err));
  // Other layers (e.g. the AI layer) may throw any Error carrying { code: string, status: 4xx|5xx, details? }.
  const coded = err as { code?: unknown; status?: unknown; details?: unknown };
  if (err instanceof Error && typeof coded.code === "string" && typeof coded.status === "number" && coded.status >= 400 && coded.status < 600)
    return apiError(coded.code, err.message, coded.details, coded.status);
  console.error("[api] unhandled error", err);
  return apiError("internal", "internal error");
}

/** Wrap a route handler: every thrown error becomes a consistent ApiError response. */
export function route<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (err) {
      if (isNextControlFlow(err)) throw err;
      return errorResponse(err);
    }
  };
}

export function zodIssues(err: z.ZodError): { path: string; code: string; message: string }[] {
  return err.issues.slice(0, 50).map((i) => ({ path: i.path.map(String).join("."), code: i.code, message: i.message }));
}

/* ------------------------------------------------------------------ */
/* Origin check (CSRF defence for cookie-authenticated mutations)      */
/* ------------------------------------------------------------------ */

/**
 * Browsers always send Origin on cross-origin POST/PUT/PATCH/DELETE. A present Origin must be this server's
 * origin (or ATELIER_ALLOWED_ORIGINS). A missing Origin is accepted only when Sec-Fetch-Site is absent
 * (non-browser clients) or says same-origin / none.
 */
export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (!origin) return fetchSite === null || fetchSite === "same-origin" || fetchSite === "none";
  if (origin === "null") return false;
  const url = new URL(request.url);
  const allowed = new Set<string>([url.origin, ...extraAllowedOrigins()]);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(/:$/, "");
    allowed.add(`${proto}://${host}`);
  }
  return allowed.has(origin.replace(/\/+$/, ""));
}

export function assertSameOrigin(request: Request): void {
  if (!isAllowedOrigin(request)) throw new AppError("origin_mismatch", "cross-origin request refused");
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

/**
 * Read the raw body with a hard byte limit: a declared Content-Length above the limit is refused up front, and the
 * stream is counted chunk by chunk so a chunked body cannot be buffered past the limit (QA-006).
 */
export async function readBodyLimited(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > maxBytes)
    throw new AppError("payload_too_large", `body exceeds ${maxBytes} bytes`, { maxBytes });
  if (!request.body) return new Uint8Array(new ArrayBuffer(0));
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new AppError("payload_too_large", `body exceeds ${maxBytes} bytes`, { maxBytes });
    }
    chunks.push(value);
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/** Parse multipart/form-data from a size-limited body. */
export async function readFormDataLimited(request: Request, maxBytes: number): Promise<FormData> {
  const type = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\b/i.test(type)) throw new AppError("unsupported_media_type", "expected multipart/form-data");
  const bytes = await readBodyLimited(request, maxBytes);
  try {
    return await new Response(bytes, { headers: { "content-type": type } }).formData();
  } catch {
    throw new AppError("invalid_input", "malformed multipart body");
  }
}

export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
  opts: { maxBytes?: number } = {},
): Promise<T> {
  const maxBytes = opts.maxBytes ?? LIMITS.jsonBodyBytes;
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json\b/i.test(type)) throw new AppError("unsupported_media_type", "expected application/json");
  const text = new TextDecoder().decode(await readBodyLimited(request, maxBytes));
  let data: unknown;
  try {
    data = text.length ? JSON.parse(text) : {};
  } catch {
    throw new AppError("invalid_json", "body is not valid JSON");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new AppError("invalid_input", "invalid input", zodIssues(parsed.error));
  return parsed.data;
}

export function parseQuery<T>(request: Request, schema: z.ZodType<T>): T {
  const url = new URL(request.url);
  const raw: Record<string, string | string[]> = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    raw[key] = values.length > 1 ? values : values[0];
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new AppError("invalid_input", "invalid query", zodIssues(parsed.error));
  return parsed.data;
}

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** Validate an opaque id from the URL before touching storage (400 invalid_id otherwise). */
export function parseId(value: string | undefined): string {
  if (typeof value !== "string" || !ID_RE.test(value)) throw new AppError("invalid_id", "malformed id");
  return value;
}

export type { ErrorCode };
