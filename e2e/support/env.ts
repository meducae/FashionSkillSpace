/**
 * Where the e2e run points and what it may do there. OWNER: atelier-qa.
 *
 * Specs that create data (versions, notes, uploads, reviews) only run against the QA server (port 3009,
 * data dir .data/qa), never against the shared :3006 server or the :3000 live demo, unless QA_ALLOW_MUTATIONS=1.
 */
import { test } from "@playwright/test";

export const BASE_URL = (process.env.BASE_URL ?? `http://127.0.0.1:${process.env.QA_PORT ?? 3009}`).replace(/\/$/, "");

const port = new URL(BASE_URL).port;
export const IS_QA_SERVER = port === String(process.env.QA_PORT ?? 3009);
export const CAN_MUTATE = IS_QA_SERVER || process.env.QA_ALLOW_MUTATIONS === "1";

if (port === "3000" && process.env.QA_ALLOW_LIVE_DEMO !== "1") {
  throw new Error("Refusing to run e2e against the live demo on :3000. Use :3009 (default) or :3006.");
}

/** Call at the top of a describe block whose tests write data. */
export function requiresMutations(): void {
  test.skip(!CAN_MUTATE, `writes data: run against the QA server (:3009), not ${BASE_URL}`);
}

/** Same-origin Origin header for mutating API requests (the server rejects mutations without it). */
export const ORIGIN_HEADERS = { Origin: BASE_URL } as const;
