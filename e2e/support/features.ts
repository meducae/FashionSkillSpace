/**
 * Which product areas have landed. OWNER: atelier-qa.
 *
 * A spec for a landed feature FAILS when its route or API is missing. A spec for a feature that has not landed
 * is skipped, and the skip names the feature. QA flips these flags as features land, so a later regression
 * (for example a page turning into a 404) fails the run. It is never silently skipped.
 *
 * Try specs for unlanded features with QA_FEATURES=all, or with a list such as QA_FEATURES=auth,projectsApi.
 */
import { test } from "@playwright/test";

const LANDED_FLAGS = {
  shell: false, // public header/footer, locale switcher, not-found/error pages (uipub)
  landing: false, // editorial landing on / (uipub)
  auth: false, // /signin, /signup, session cookie (platform + uipub)
  demoLogin: false, // one-click demo personas (platform endpoint + uipub cards)
  projectsApi: false, // /api/projects/** reads (platform)
  versionsApi: false, // version create/restore/adopt, 409 on stale parent (platform)
  blobsApi: false, // GET /api/blobs/:hash with authz (platform)
  uploads: false, // POST /api/projects/:id/assets (platform + codex-assets)
  realtime: false, // GET /api/projects/:id/events SSE (platform)
  projectPage: false, // /projects/[projectId] (uiws)
  workspace: false, // /projects/[projectId]/atelier/[designId] (uiws + codex-engine)
  review: false, // /projects/[projectId]/reviews/[reviewId] (uiws)
  discover: false, // /discover (uipub)
  brief: false, // /briefs/[briefId] (uipub)
  house: false, // /houses/[slug] (uipub)
  folio: false, // /u/[handle] (uipub)
  studio: false, // /studio, /studio/briefs/new, /studio/talent (uipub + ai)
  credits: false, // /credits (uipub)
  ai: false, // /api/ai/** and AI panels (ai)
} as const;

export type Feature = keyof typeof LANDED_FLAGS;

const forced = new Set((process.env.QA_FEATURES ?? "").split(",").map((s) => s.trim()).filter(Boolean));

export function isLanded(feature: Feature): boolean {
  return LANDED_FLAGS[feature] || forced.has("all") || forced.has(feature);
}

/** Skip the current test or describe block unless every listed feature has landed. */
export function needs(...features: Feature[]): void {
  const missing = features.filter((f) => !isLanded(f));
  test.skip(missing.length > 0, `not landed yet: ${missing.join(", ")}`);
}
