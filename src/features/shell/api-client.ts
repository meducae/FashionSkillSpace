/**
 * Small typed JSON client for the platform's route handlers (browser side).
 * Errors come back as { ok: false, code } using the platform's ApiError codes; never throws.
 */
import type { VersionDetail } from "@/contracts/domain";

export type ClientResult<T> = { ok: true; data: T } | { ok: false; code: string; status: number };

export async function requestJson<T>(
  url: string,
  init: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; signal?: AbortSignal } = {},
): Promise<ClientResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      credentials: "same-origin",
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return { ok: false, code: "aborted", status: 0 };
    return { ok: false, code: "network", status: 0 };
  }
  if (res.status === 204) return { ok: true, data: undefined as T };
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const code =
      body && typeof body === "object" && "error" in body && body.error && typeof body.error === "object" && "code" in body.error
        ? String((body.error as { code: unknown }).code)
        : res.status === 404
          ? "not_found"
          : res.status === 401
            ? "unauthenticated"
            : res.status === 403
              ? "forbidden"
              : "unknown";
    return { ok: false, code, status: res.status };
  }
  return { ok: true, data: body as T };
}

export function fetchVersionDetail(versionId: string, signal?: AbortSignal) {
  return requestJson<VersionDetail>(`/api/versions/${encodeURIComponent(versionId)}`, { signal });
}
