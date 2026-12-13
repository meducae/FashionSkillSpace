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
  shell: true, // public header/footer, locale switcher, not-found/error pages (uipub)
  landing: true, // editorial landing on / (uipub)
  auth: true, // /signin, /signup, session cookie (platform + uipub)
  demoLogin: true, // one-click demo personas (platform endpoint + uipub cards)
  projectsApi: true, // /api/projects/** reads (platform)
  versionsApi: true, // version create/restore/adopt, 409 on stale parent (platform)
  blobsApi: true, // GET /api/blobs/:hash with authz (platform)
  uploads: true, // POST /api/projects/:id/assets (platform + codex-assets)
  realtime: true, // GET /api/projects/:id/events SSE (platform)
  projectPage: true, // /projects/[projectId] (uiws)
  workspace: true, // /projects/[projectId]/atelier/[designId] (uiws; viewport may still be the dev stub)
  engine: true, // the real AtelierViewport (codex-engine) is the workspace default since 13 Dec (QA-036)
  review: true, // /projects/[projectId]/reviews/[reviewId] (uiws)
  discover: true, // /discover (uipub)
  brief: true, // /briefs/[briefId] (uipub)
  house: true, // /houses/[slug] (uipub)
  folio: true, // /u/[handle] (uipub)
  studio: true, // /studio, /studio/briefs/new, /studio/talent (uipub + ai)
  credits: true, // /credits (uipub)
  designKit: true, // /internal/design: every src/ui primitive rendered (components)
  aiApi: true, // /api/ai/** runs, proposals, health (ai)
  ai: true, // AI panels in the workspace and studio (ai)
  create: true, // /create, the garment builder (lead, UX v3 / D-022)
  // Fashion Design System (D-023, docs/sessions/fds.md): switched on as each owner reports.
  fdsApi: false, // POST /api/projects/:id/garments + garment-assets (platform + atelier-garment)
  fdsCreate: false, // /create → Create a design (lead + uiws editor)
  fdsEdit: false, // the studio's Edit design + spec-aware compare (uiws)
  fdsMenu: false, // Create menu: Create a design · Use a template · Import 3D (uipub)
  fdsPerf: false, // generation + phone orbit performance on a generated garment
  fdsAiProposal: false, // <GarmentProposal> in /create's Create a design (ai; mounted by the lead)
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
