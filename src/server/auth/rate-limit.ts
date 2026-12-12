/**
 * Fixed-window-with-decay limiter (in memory, single process). OWNER: atelier-platform.
 * Used for sign-in (per IP and per account), sign-up and demo access.
 */
interface Bucket {
  hits: number[];
}

const holder = globalThis as typeof globalThis & { __atelierRateLimits?: Map<string, Bucket> };
const buckets: Map<string, Bucket> = (holder.__atelierRateLimits ??= new Map());

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function prune(bucket: Bucket, windowMs: number, now: number) {
  while (bucket.hits.length && bucket.hits[0] <= now - windowMs) bucket.hits.shift();
}

/** Check (without recording) whether `key` is below `limit` hits in `windowMs`. */
export function peekRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  const bucket = buckets.get(key);
  if (!bucket) return { ok: true, remaining: limit, retryAfterSeconds: 0 };
  prune(bucket, windowMs, now);
  const ok = bucket.hits.length < limit;
  const retryAfterSeconds = ok ? 0 : Math.max(1, Math.ceil((bucket.hits[0] + windowMs - now) / 1000));
  return { ok, remaining: Math.max(0, limit - bucket.hits.length), retryAfterSeconds };
}

/** Record one hit for `key`. */
export function hitRateLimit(key: string, windowMs: number, now = Date.now()): void {
  let bucket = buckets.get(key);
  if (!bucket) buckets.set(key, (bucket = { hits: [] }));
  prune(bucket, windowMs, now);
  bucket.hits.push(now);
  if (buckets.size > 50_000) {
    // Defensive cap: drop the oldest keys (Map keeps insertion order).
    for (const k of [...buckets.keys()].slice(0, 10_000)) buckets.delete(k);
  }
}

/** Check and record in one step. */
export function takeRateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  const result = peekRateLimit(key, limit, windowMs, now);
  if (result.ok) hitRateLimit(key, windowMs, now);
  return result;
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/**
 * Client address for rate limiting. Forwarding headers are client-controlled unless a trusted proxy sets them,
 * so they are read only with ATELIER_TRUST_PROXY=1 (QA-005). Without a proxy, Next.js does not expose the socket
 * address to route handlers, so every direct client shares one "direct" bucket (callers use a higher limit for it)
 * and per-account limits carry the brute-force protection.
 */
export function clientAddress(headers: Headers): string {
  if (process.env.ATELIER_TRUST_PROXY === "1") {
    const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const real = headers.get("x-real-ip")?.trim();
    if (forwarded || real) return `ip:${forwarded || real}`;
  }
  return "direct";
}
