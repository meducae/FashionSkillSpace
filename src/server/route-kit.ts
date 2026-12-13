/** Small helpers for /api route handlers. OWNER: atelier-platform. */
import "server-only";
import { AppError } from "./errors";
import { parseId } from "./http";

/** Await dynamic route params and validate every value as an opaque id (400 invalid_id before any lookup). */
export async function ids<T extends Record<string, string>>(params: Promise<T>): Promise<T> {
  const raw = await params;
  const out = {} as Record<string, string>;
  for (const [k, v] of Object.entries(raw)) out[k] = parseId(v);
  return out as T;
}

/** 404 (never 403) for missing or invisible resources. */
export function found<T>(value: T | null | undefined, what = "resource"): T {
  if (value === null || value === undefined) throw new AppError("not_found", `${what} not found`);
  return value;
}
