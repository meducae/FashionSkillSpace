/**
 * Server configuration. Read lazily (functions, not constants) so scripts and tests can set
 * process.env before first use. OWNER: atelier-platform.
 *
 *   ATELIER_DATA_DIR         root for db/ and blobs/ (default ./storage)
 *   ATELIER_DEMO_LOGIN       "1"/"0" — one-click demo personas (default: on outside production)
 *   ATELIER_ALLOWED_ORIGINS  extra origins accepted on mutations, comma-separated
 */
import path from "node:path";

export function dataDir(): string {
  const configured = process.env.ATELIER_DATA_DIR?.trim();
  return path.resolve(process.cwd(), configured || "storage");
}

export function dbFile(): string {
  return path.join(dataDir(), "db", "atelier.sqlite");
}

export function blobsDir(): string {
  return path.join(dataDir(), "blobs");
}

export function migrationsDir(): string {
  return path.join(process.cwd(), "drizzle");
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function demoLoginEnabled(): boolean {
  const value = process.env.ATELIER_DEMO_LOGIN?.trim().toLowerCase();
  if (value === "1" || value === "true" || value === "on") return true;
  if (value === "0" || value === "false" || value === "off") return false;
  return !isProduction();
}

export function extraAllowedOrigins(): string[] {
  return (process.env.ATELIER_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

/** Hard limits enforced by the API (bytes unless noted). */
export const LIMITS = {
  /** Same default as processAsset (codex-assets). */
  assetUploadBytes: 60 * 1024 * 1024,
  /** A captured view (PNG/WebP/JPEG). */
  imageUploadBytes: 8 * 1024 * 1024,
  /** Canonical JSON of a design state (versions and drafts). */
  stateBytes: 256 * 1024,
  /** Any JSON request body. */
  jsonBodyBytes: 1024 * 1024,
  previewsPerVersion: 6,
  creditsPerVersion: 16,
} as const;

export const SESSION_COOKIE = "atelier_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Sessions are extended (sliding expiry) at most once per this interval. */
export const SESSION_TOUCH_MS = 6 * 60 * 60 * 1000;
