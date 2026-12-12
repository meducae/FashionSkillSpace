/**
 * Client calls to the platform's auth endpoints (architecture §5: Origin-checked JSON POSTs that set or clear the
 * httpOnly session cookie). Every failure comes back as a stable error code; the UI maps codes to messages.
 */
import type { ProjectRole } from "@/contracts/roles";

export type AuthFailure = { ok: false; code: string; status: number; fieldErrors: Record<string, string[]> };
export type AuthResult = { ok: true } | AuthFailure;

export const AUTH_ENDPOINTS = {
  signIn: "/api/auth/signin",
  signUp: "/api/auth/signup",
  demo: "/api/auth/demo",
} as const;

function readFieldErrors(details: unknown): Record<string, string[]> {
  // Accept zod's flatten() shape ({ fieldErrors: { field: [msg] } }) or a plain { field: [msg] } map.
  if (!details || typeof details !== "object") return {};
  const source =
    "fieldErrors" in details && details.fieldErrors && typeof details.fieldErrors === "object"
      ? (details.fieldErrors as Record<string, unknown>)
      : (details as Record<string, unknown>);
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(source)) {
    if (Array.isArray(value)) out[key] = value.filter((v): v is string => typeof v === "string");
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
    return { ok: false, code: "network", status: 0, fieldErrors: {} };
  }
  if (res.ok) return { ok: true };
  let code = res.status === 429 ? "rate_limited" : "unknown";
  let fieldErrors: Record<string, string[]> = {};
  try {
    const data = (await res.json()) as { error?: { code?: string; details?: unknown } };
    if (data.error?.code) code = data.error.code;
    fieldErrors = readFieldErrors(data.error?.details);
  } catch {
    // Non-JSON error body: keep the status-derived code.
  }
  return { ok: false, code, status: res.status, fieldErrors };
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
