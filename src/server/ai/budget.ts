/**
 * Optional AI run budget for a public instance (D-021). The public demo behind the presentation's QR code runs AI for
 * real, and it shares the ChatGPT plan with the live demo on stage; these caps keep visitors from using it all up.
 *   ATELIER_AI_RUNS_PER_HOUR          all visitors together, per rolling hour
 *   ATELIER_AI_RUNS_PER_CLIENT_HOUR   per client address, per rolling hour
 * Unset (the default, and the stage instance) means no cap. A spent budget is reported like the plan's own limit,
 * "usage_limited" with the time it frees up, so the UI says honestly when AI is available again.
 */
import { hitRateLimit, peekRateLimit } from "@/server/auth/rate-limit";
import { AiError } from "./errors";

const HOUR = 60 * 60 * 1000;

function cap(name: string): number | null {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Charges one run start against the configured caps; throws usage_limited when a cap is spent. */
export function chargeAiRun(client: string, now = Date.now()): void {
  const checks: Array<[key: string, limit: number]> = [];
  const total = cap("ATELIER_AI_RUNS_PER_HOUR");
  const perClient = cap("ATELIER_AI_RUNS_PER_CLIENT_HOUR");
  if (total) checks.push(["ai-runs:all", total]);
  if (perClient) checks.push([`ai-runs:${client}`, perClient]);
  for (const [key, limit] of checks) {
    const r = peekRateLimit(key, limit, HOUR, now);
    if (!r.ok) {
      throw new AiError("usage_limited", "This demo's AI budget for the hour is used up.", {
        retryAt: new Date(now + r.retryAfterSeconds * 1000).toISOString(),
      });
    }
  }
  for (const [key] of checks) hitRateLimit(key, HOUR, now);
}
