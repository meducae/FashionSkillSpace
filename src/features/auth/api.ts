/**
 * Client calls to the platform's auth endpoints (architecture §5: Origin-checked JSON POSTs that set or clear the
 * httpOnly session cookie). Every failure comes back as a stable error code; the UI maps codes to messages.
 */
import type { ProjectRole } from "@/contracts/roles";

/** A failed call: a stable top-level code plus, for invalid input, the zod issue code per field (first issue wins). */
export type AuthFailure = { ok: false; code: string; status: number; fieldIssues: Record<string, string> };
export type AuthResult = { ok: true } | AuthFailure;

export const AUTH_ENDPOINTS = {
  signIn: "/api/auth/signin",
  signUp: "/api/auth/signup",
  demo: "/api/auth/demo",
} as const;

/**
 * The platform serialises invalid input as `details: [{ path, code, message }]` (src/server/http.ts zodIssues).
 * We keep the field (first path segment) and the zod issue code; messages are translated by the form, never shown raw.
 */
export function readFieldIssues(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!Array.isArray(details)) return out;
  for (const issue of details) {
    if (!issue || typeof issue !== "object") continue;
    const { path, code } = issue as { path?: unknown; code?: unknown };
    const field = typeof path === "string" ? path.split(".")[0] : "";
    if (field && typeof code === "string" && !(field in out)) out[field] = code;
  }
  return out;
}

async function post(path: string, body: unknown): Promise<AuthResult> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, code: "network", status: 0, fieldIssues: {} };
  }
  if (res.ok) return { ok: true };
  let code = res.status === 429 ? "rate_limited" : "unknown";
  let fieldIssues: Record<string, string> = {};
  try {
    const data = (await res.json()) as { error?: { code?: string; details?: unknown } };
    if (data.error?.code) code = data.error.code;
    fieldIssues = readFieldIssues(data.error?.details);
  } catch {
    // Non-JSON error body: keep the status-derived code.
  }
  return { ok: false, code, status: res.status, fieldIssues };
}

export function signIn(input: { email: string; password: string }) {
  return post(AUTH_ENDPOINTS.signIn, input);
}

export function signUp(input: {
  name: string;
  handle: string;
  email: string;
  password: string;
  primaryRole: ProjectRole;
}) {
  return post(AUTH_ENDPOINTS.signUp, input);
}

export function demoSignIn(handle: string) {
  return post(AUTH_ENDPOINTS.demo, { handle });
}
