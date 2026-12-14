/**
 * Static fixtures for the /internal/ai specimen page ONLY (never used by product pages). They mirror the
 * exact shapes the API returns so every component state can be rendered and screenshotted without a model
 * call. The page labels them "Specimen — fixture data". OWNER: atelier-ai.
 */
import type { CreativeReview, ProjectPlan, TalentMatch } from "@/contracts/ai";
import type { AiRunDTO, UserSummary } from "@/contracts/domain";
import type { DesignState } from "@/contracts/design-state";
import type { AiContextSummary, AiHealth, AiRunDetail } from "../api-types";

const HASH = "0".repeat(64);
const T0 = "2026-12-13T09:02:00.000Z";
const at = (s: number) => new Date(Date.parse(T0) + s * 1000).toISOString();

const person = (id: string, name: string, role: UserSummary["primaryRole"]): UserSummary => ({
  id,
  handle: id,
  name,
  avatarUrl: null,
  primaryRole: role,
  headline: null,
  location: null,
  isSeed: true,
});

export const FX_PEOPLE = {
  designer: person("specimen-designer", "Dilnoza R.", "designer"),
  director: person("specimen-director", "Marc V.", "art_director"),
  rep: person("specimen-rep", "Aziza K.", "brand_rep"),
  candidates: [
    person("specimen-c1", "Kamola T.", "designer"),
    person("specimen-c2", "Bekzod A.", "textile_specialist"),
    person("specimen-c3", "Lena M.", "designer"),
    person("specimen-c4", "Ravshan Y.", "3d_artist"),
  ],
};

export function healthFixture(kind: "available" | "limited" | "signed_out"): AiHealth {
  const limitedUntil = new Date();
  limitedUntil.setHours(4, 44, 0, 0);
  if (limitedUntil.getTime() < Date.now()) limitedUntil.setDate(limitedUntil.getDate() + 1);
  return {
    status: kind === "available" ? "available" : "unavailable",
    reason: kind === "limited" ? "usage_limited" : kind === "signed_out" ? "auth_required" : null,
    retryAt: kind === "limited" ? limitedUntil.toISOString() : null,
    binary: { present: true, version: "codex-cli 0.171.0" },
    auth: { state: kind === "signed_out" ? "signed_out" : "signed_in", link: "linked" },
    model: "gpt-6.2-astra",
    queue: { running: 0, waiting: 0, concurrency: 1 },
    latency: [],
    checkedAt: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Creative Director                                                   */
/* ------------------------------------------------------------------ */

const baseState: DesignState = {
  schema: "atelier/design-state@1",
  base: { assetId: "column-dress", blobHash: HASH },
  parts: { "p0-shell": { material: "crepe-satin", color: "#2b2724" }, "p1-lining": { color: "#5a1e1e" } },
  accessories: [],
  presentation: { environment: "atelier", exposure: 1, background: "#d8d5cf", mannequin: true },
};

export const cdContext: AiContextSummary = {
  kind: "creative_review",
  piece: { title: "Column dress", category: "dress" },
  version: { id: "specimen-v7", number: 7 },
  brief: { id: "specimen-brief", title: "Resort 2028", house: "Maison Aral" },
  criteria: { standard: 6, brief: 3 },
  parts: 3,
  changes: 2,
  fabrics: 18,
  notes: 2,
  decisions: 1,
  otherPieces: 2,
  views: [],
  focus: "Does the lining fight the brief's palette?",
  focusPart: { id: "p1-lining", name: "Lining" },
  partNames: { "p0-shell": "Shell", "p1-lining": "Lining", "p2-waistband": "Waistband" },
  fabricNames: { "crepe-satin": "Crêpe satin", linen: "Blue linen", "crepe-georgette": "Crêpe georgette" },
  accessoryNames: {},
  briefAvailable: { id: "specimen-brief", title: "Resort 2028", house: "Maison Aral" },
  availableViews: [],
  looks: {
    "p0-shell": { override: { material: "crepe-satin", color: "#2b2724" }, authoredColor: "#3a3a3a" },
    "p1-lining": { override: { color: "#5a1e1e" }, authoredColor: "#1f1f1f" },
    "p2-waistband": { override: null, authoredColor: "#2b2724" },
  },
  fabricInfo: {
    "crepe-satin": { thumbnail: "/library/materials/crepe-satin/thumbnail.webp", color: "#ffffff", tintable: true },
    linen: { thumbnail: "/library/materials/linen/thumbnail.webp", color: "#ffffff", tintable: true },
    "crepe-georgette": { thumbnail: "/library/materials/crepe-georgette/thumbnail.webp", color: "#ffffff", tintable: true },
  },
};

const steps = (upTo: number, failedAt?: number) => {
  const all: AiRunDTO["steps"] = [
    { key: "context", status: "done", at: at(0), detail: '{"parts":3,"changes":2,"fabrics":18,"notes":2,"decisions":1,"pieces":2,"criteria":9}' },
    { key: "views", status: "done", at: at(1), detail: '{"count":0}' },
    { key: "dispatch", status: "done", at: at(2), detail: '{"effort":"medium"}' },
    { key: "reasoning", status: "done", at: at(3), detail: '{"seconds":31.4}' },
    { key: "output", status: "done", at: at(35), detail: '{"inputTokens":6120,"outputTokens":1480,"seconds":33.1}' },
    { key: "schema", status: "done", at: at(35), detail: '{"adjusted":0}' },
    { key: "references", status: "done", at: at(35), detail: '{"dropped":2}' },
    { key: "persist", status: "done", at: at(36) },
  ];
  return all.slice(0, upTo).map((s, i) =>
    i === upTo - 1 && failedAt === undefined && upTo < all.length ? { ...s, status: "active" as const, at: new Date(Date.now() - 14_000).toISOString() } : i === failedAt ? { ...s, status: "failed" as const } : s,
  );
};

const runBase = (over: Partial<AiRunDTO>): AiRunDTO => ({
  id: "specimen-run",
  kind: "creative_review",
  status: "succeeded",
  provider: "codex-cli",
  model: "gpt-6.2-astra",
  steps: steps(8),
  output: null,
  dropped: [],
  error: null,
  requestedBy: FX_PEOPLE.designer,
  projectId: "specimen-project",
  designId: "specimen-design",
  versionId: "specimen-v7",
  briefId: null,
  createdAt: at(0),
  startedAt: at(0),
  finishedAt: at(36),
  ...over,
});

const review: CreativeReview = {
  summary: "Clean, resort-right column — but the oxblood lining (#5A1E1E) fights the sun-bleached palette at the back vent.",
  scores: [
    { criterionId: "brief-palette", label: "Palette fidelity", score: 3, rationale: "Shell is on palette; the lining sits outside it in the back view." },
    { criterionId: "brief-silhouette", label: "Resort silhouette", score: 4, rationale: "Long column with ease at the hem suits warm-weather evenings." },
    { criterionId: "colour_harmony", label: "Colour harmony", score: 3, rationale: "Two dark values compete instead of grading from shell to lining." },
    { criterionId: "brand_alignment", label: "Brand alignment", score: 4, rationale: "Quiet, unbranded surfaces fit Maison Aral's restraint." },
  ],
  observations: [
    { id: "o1", kind: "issue", title: "Lining louder than the shell", detail: "At the back vent the oxblood shows as a saturated flash against the charcoal satin.", partId: "p1-lining", view: "back", severity: "medium" },
    { id: "o2", kind: "strength", title: "Clean column", detail: "One uninterrupted vertical from shoulder to hem; nothing competes with the drape.", partId: "p0-shell", view: "front", severity: null },
    { id: "o3", kind: "question", title: "Waistband finish", detail: "Is the waistband meant to read as a separate band, or blend into the shell?", partId: "p2-waistband", view: null, severity: null },
  ],
  proposals: [],
  outOfScope: ["Drape of the crêpe on a moving body needs a toile fitting.", "Lining weight against the shell must be checked on a physical sample."],
};

export function cdDetail(state: "running" | "queued" | "succeeded" | "failed" | "testDouble"): AiRunDetail {
  const proposalWalnut = {
    id: "specimen-p1",
    runId: "specimen-run",
    designId: "specimen-design",
    baseVersionId: "specimen-v7",
    title: "Walnut lining",
    rationale: "Moves the lining into the brief's warm earth range so the shell leads.",
    expectedEffect: "The vent reads as a soft tonal step, not a flash of red.",
    status: "pending" as const,
    decidedBy: null,
    decidedAt: null,
    resultingVersionId: null,
    order: 0,
    patch: [{ op: "set_part" as const, partId: "p1-lining", set: { color: "#6b4f3a" } }],
    changedPartIds: ["p1-lining"],
    previewState: { ...baseState, parts: { ...baseState.parts, "p1-lining": { color: "#6b4f3a" } } },
    baseVersionNumber: 7,
    resultingVersionNumber: null,
    resultingIsHead: false,
    undoneVersionNumber: null,
  };
  const liningSand = {
    ...proposalWalnut,
    id: "specimen-p1b",
    title: "Sand lining",
    rationale: "The lightest option: the lining disappears into the brief's sand.",
    expectedEffect: "Almost no contrast at the vent.",
    order: 1,
    patch: [{ op: "set_part" as const, partId: "p1-lining", set: { color: "#c9b28f" } }],
    previewState: { ...baseState, parts: { ...baseState.parts, "p1-lining": { color: "#c9b28f" } } },
  };
  const liningGeorgette = {
    ...proposalWalnut,
    id: "specimen-p1c",
    title: "Stone georgette lining",
    rationale: "A lighter, airier lining fabric in stone for warm evenings.",
    expectedEffect: "Softer movement at the vent; reads cooler.",
    order: 2,
    status: "rejected" as const,
    decidedBy: FX_PEOPLE.designer,
    decidedAt: at(380),
    patch: [{ op: "set_part" as const, partId: "p1-lining", set: { material: "crepe-georgette", color: "#bfb6a8" } }],
    previewState: { ...baseState, parts: { ...baseState.parts, "p1-lining": { material: "crepe-georgette", color: "#bfb6a8" } } },
  };
  const proposalSand = {
    ...proposalWalnut,
    id: "specimen-p2",
    title: "Linen waistband",
    rationale: "A matt linen band at the waist connects the look to the collection.",
    expectedEffect: "A light break at the waist; proportions read longer.",
    status: "accepted" as const,
    decidedBy: FX_PEOPLE.designer,
    decidedAt: at(400),
    resultingVersionId: "specimen-v8",
    order: 3,
    patch: [{ op: "set_part" as const, partId: "p2-waistband", set: { material: "linen", color: "#d8c3a0", roughness: 0.8 } }],
    changedPartIds: ["p2-waistband"],
    resultingVersionNumber: 8,
    resultingIsHead: true,
    undoneVersionNumber: null,
  };
  const base: AiRunDetail = {
    run: runBase({}),
    queuePosition: null,
    context: cdContext,
    proposals: [],
    pinned: [],
    retryAt: null,
    people: [],
  };
  switch (state) {
    case "queued":
      return { ...base, run: runBase({ status: "queued", steps: [], startedAt: null, finishedAt: null }), queuePosition: 2, context: null };
    case "running":
      return { ...base, run: runBase({ status: "running", steps: steps(4), finishedAt: null }), queuePosition: 0, context: null };
    case "failed":
      return {
        ...base,
        run: runBase({ status: "failed", steps: steps(6, 5), error: { code: "schema_invalid", message: "" } }),
      };
    case "testDouble":
    case "succeeded":
      return {
        ...base,
        run: runBase({
          model: state === "testDouble" ? "test-double" : "gpt-6.2-astra",
          output: { ...review, proposals: [] },
          dropped: [
            { path: "observations[3]", reason: "unknown_part:p7-pocket-flap" },
            { path: "proposals[2]", reason: "unknown_fabric:velvet-midnight-3" },
          ],
        }),
        proposals: [proposalWalnut, liningSand, liningGeorgette, proposalSand],
        pinned: [{ observationId: "o1", noteId: "specimen-note", noteNumber: 4 }],
      };
  }
}

export const cdHistory: AiRunDTO[] = [cdDetail("succeeded").run, { ...cdDetail("failed").run, id: "specimen-run-older", createdAt: at(-3600) }];

/* ------------------------------------------------------------------ */
/* Project Architect                                                   */
/* ------------------------------------------------------------------ */

export const planContext: AiContextSummary = {
  kind: "project_plan",
  brief: { id: "specimen-brief", title: "Resort 2028", house: "Maison Aral", status: "draft" },
  criteria: 3,
  requiredRoles: 4,
  daysToDeadline: 28,
  instructions: null,
  revisionOf: null,
};

export const planOutput: ProjectPlan = {
  title: "Resort 2028 — three evening looks",
  summary: "A small team develops three resort evening looks in ATELIER, from palette research to signed-off renders, with a toile fitting for the hero dress before submission.",
  roles: [
    { role: "designer", count: 2, responsibility: "Silhouettes and colourways for three looks", why: "The brief asks for a coherent capsule, not a single piece." },
    { role: "textile_specialist", count: 1, responsibility: "Curates crêpe, satin and linen with realistic scale", why: "The palette depends on how fabrics take colour." },
    { role: "art_director", count: 1, responsibility: "Signs off each look against the brief's criteria", why: "The house judges palette fidelity and silhouette." },
    { role: "photographer", count: 1, responsibility: "Lookbook renders in daylight and evening light", why: "Deliverables include presentation renders." },
  ],
  milestones: [
    { key: "m1", title: "Palette and silhouettes", dueInDays: 7, deliverables: ["Moodboard of the sun-bleached palette", "First version of each look"] },
    { key: "m2", title: "Fabrication and alternatives", dueInDays: 16, deliverables: ["Two colourway alternatives per look"] },
    { key: "m3", title: "Sign-off and lookbook", dueInDays: 26, deliverables: ["Signed-off looks", "Front, back and three-quarter renders"] },
  ],
  tasks: [
    { key: "t1", title: "Palette research", description: "Collect references for the sun-bleached palette.", role: "designer", milestoneKey: "m1", dependsOn: [] },
    { key: "t2", title: "Fabric library", description: "Add crêpe, satin and linen with the right scale.", role: "textile_specialist", milestoneKey: "m1", dependsOn: [] },
    { key: "t3", title: "First versions", description: "Build V1 of each look in the atelier.", role: "designer", milestoneKey: "m1", dependsOn: ["t1", "t2"] },
    { key: "t4", title: "Colourway alternatives", description: "Two alternatives per look from the palette.", role: "designer", milestoneKey: "m2", dependsOn: ["t3"] },
    { key: "t5", title: "Sign-off", description: "Art director scores each look against the criteria.", role: "art_director", milestoneKey: "m3", dependsOn: ["t4"] },
    { key: "t6", title: "Lookbook renders", description: "Daylight and evening renders of the signed-off looks.", role: "photographer", milestoneKey: "m3", dependsOn: ["t5"] },
  ],
  evaluationCriteria: [
    { key: "c1", name: "Palette fidelity", description: "Stays inside the sun-bleached palette.", weight: 40 },
    { key: "c2", name: "Resort silhouette", description: "Ease and length for warm evenings.", weight: 35 },
    { key: "c3", name: "Collection coherence", description: "Three looks read as one capsule.", weight: 25 },
  ],
  deliverables: ["Three signed-off looks", "Lookbook renders", "GLB exports for CLO 3D"],
  risks: ["Digital satin sheen may differ from the physical sample.", "Four weeks is tight for three looks with alternatives."],
  questionsForBrand: ["Is a physical toile expected before submission?", "Can the team use the house's archive prints?"],
};

export function planDetail(state: "running" | "succeeded"): AiRunDetail {
  const run = runBase({
    id: "specimen-plan-run",
    kind: "project_plan",
    projectId: null,
    designId: null,
    versionId: null,
    briefId: "specimen-brief",
    requestedBy: FX_PEOPLE.rep,
    steps: steps(8)
      .filter((s) => s.key !== "views")
      .map((s) => (s.key === "context" ? { ...s, detail: '{"criteria":3,"roles":4,"requirements":5,"revision":0}' } : s.key === "references" ? { ...s, detail: '{"dropped":1}' } : s)),
    output: planOutput,
    dropped: [{ path: "tasks[6].dependsOn", reason: "dependency_cycle:t2→t6" }],
  });
  if (state === "running") {
    return {
      run: { ...run, status: "running", output: null, dropped: [], finishedAt: null, steps: run.steps.slice(0, 3).map((s, i) => (i === 2 ? { ...s, key: "reasoning" as const, status: "active" as const, at: new Date(Date.now() - 9000).toISOString() } : s)) },
      queuePosition: 0,
      context: null,
      proposals: [],
      pinned: [],
      retryAt: null,
      people: [],
    };
  }
  return { run, queuePosition: null, context: planContext, proposals: [], pinned: [], retryAt: null, people: [] };
}

/* ------------------------------------------------------------------ */
/* Talent Intelligence                                                 */
/* ------------------------------------------------------------------ */

export const talentOutput: TalentMatch = {
  method: "Weighed art-director and house sign-offs most, then brief selections; preferred evidence from several projects over many items from one.",
  recommendations: [
    {
      userId: "specimen-c1",
      fit: "strong",
      summary: "Two signed-off evening dresses with high palette scores, one selected for a house brief.",
      reasons: [
        { claim: "Evening silhouettes approved by an art director with 5/5 on palette fidelity.", evidenceIds: ["ev-1", "ev-2"] },
        { claim: "Selected by a house for a resort brief.", evidenceIds: ["ev-3"] },
      ],
      gaps: ["No verified textile curation yet."],
    },
    {
      userId: "specimen-c2",
      fit: "promising",
      summary: "Strong fabrication work; fewer finished looks.",
      reasons: [{ claim: "Fabric library curated for a signed-off capsule.", evidenceIds: ["ev-4"] }],
      gaps: ["No signed-off look as lead designer."],
    },
  ],
};

export const talentContext: AiContextSummary = {
  kind: "talent_match",
  brief: { id: "specimen-brief", title: "Resort 2028", house: "Maison Aral" },
  candidates: 4,
  evidence: 5,
  candidateIds: FX_PEOPLE.candidates.map((c) => c.id),
  evidenceIndex: {
    "ev-1": { userId: "specimen-c1", kind: "approved_version", role: "designer", redacted: false, project: "Silk Road evening", brief: null, verifiedBy: "art_director", date: "2026-10-02" },
    "ev-2": { userId: "specimen-c1", kind: "approved_version", role: "designer", redacted: true, project: null, brief: null, verifiedBy: "brand_rep", date: "2026-11-12" },
    "ev-3": { userId: "specimen-c1", kind: "brief_selection", role: "designer", redacted: false, project: "Aral capsule", brief: { title: "Summer 2027", house: "Maison Aral" }, verifiedBy: "brand_rep", date: "2026-11-20" },
    "ev-4": { userId: "specimen-c2", kind: "approved_version", role: "textile_specialist", redacted: false, project: "Aral capsule", brief: null, verifiedBy: "art_director", date: "2026-11-12" },
    "ev-5": { userId: "specimen-c4", kind: "mentor_verification", role: "3d_artist", redacted: false, project: null, brief: null, verifiedBy: "mentor", date: "2026-09-14" },
  },
};

export function talentDetail(): AiRunDetail {
  return {
    run: runBase({
      id: "specimen-talent-run",
      kind: "talent_match",
      projectId: null,
      designId: null,
      versionId: null,
      briefId: "specimen-brief",
      requestedBy: FX_PEOPLE.rep,
      steps: steps(8)
        .filter((s) => s.key !== "views")
        .map((s) => (s.key === "context" ? { ...s, detail: '{"candidates":4,"evidence":5}' } : s.key === "references" ? { ...s, detail: '{"dropped":1}' } : s)),
      output: talentOutput,
      dropped: [{ path: "recommendations[1].reasons[1]", reason: "foreign_evidence:ev-9" }],
    }),
    queuePosition: null,
    context: talentContext,
    proposals: [],
    pinned: [],
    retryAt: null,
    people: FX_PEOPLE.candidates,
  };
}

/* ------------------------------------------------------------------ */
/* Change note                                                         */
/* ------------------------------------------------------------------ */

export function noteDetail(): AiRunDetail {
  return {
    run: runBase({
      id: "specimen-note-run",
      kind: "change_note",
      steps: steps(8)
        .filter((s) => s.key !== "views")
        .map((s) => (s.key === "context" ? { ...s, detail: '{"changes":2}' } : s.key === "references" ? { ...s, detail: '{"dropped":0}' } : s)),
      output: { note: "Lining switched to silk satin and toned down to walnut (#6b4f3a); waistband moved to washed linen in sand (#d8c3a0)." },
    }),
    queuePosition: null,
    context: { kind: "change_note", changes: 2, baseVersion: 7 },
    proposals: [],
    pinned: [],
    retryAt: null,
    people: [],
  };
}

export const specimenState = baseState;

/* ------------------------------------------------------------------ */
/* Brief check                                                         */
/* ------------------------------------------------------------------ */

export const checkContext: AiContextSummary = {
  kind: "brief_check",
  brief: { id: "specimen-brief", title: "Resort 2028", house: "Maison Aral" },
  versions: 2,
  items: 5,
  checklist: [
    { id: "r1", kind: "requirement", text: "Three evening looks in the sun-bleached palette" },
    { id: "r2", kind: "requirement", text: "Breathable natural fabrics for warm evenings" },
    { id: "d1", kind: "deliverable", text: "Front, back and three-quarter renders of every look" },
    { id: "c-palette", kind: "criterion", text: "Palette fidelity: stays inside the sun-bleached palette" },
    { id: "c-silhouette", kind: "criterion", text: "Resort silhouette: ease and length for warm evenings" },
  ],
  versionLabels: { "specimen-v8": "V8 · Column dress", "specimen-w3": "V3 · Wrap skirt" },
};

export function checkDetail(): AiRunDetail {
  const check = {
    summary: "Two of the three looks are in the package and both read on-palette; the third look and the renders of the skirt are missing.",
    items: [
      { id: "r1", kind: "requirement" as const, text: "", status: "partly" as const, rationale: "Two looks are present (column dress, wrap skirt); the third is not in the package.", versionIds: ["specimen-v8", "specimen-w3"] },
      { id: "r2", kind: "requirement" as const, text: "", status: "not_evidenced" as const, rationale: "Linen and silk are chosen, but breathability can only be confirmed on a physical sample.", versionIds: [] },
      { id: "d1", kind: "deliverable" as const, text: "", status: "partly" as const, rationale: "V8 has all three views; the wrap skirt has no back or three-quarter render.", versionIds: ["specimen-v8"] },
      { id: "c-palette", kind: "criterion" as const, text: "", status: "met" as const, rationale: "Walnut lining and sand waistband in V8 sit inside the palette; approved by the art director.", versionIds: ["specimen-v8"] },
    ],
    missing: ["Add the third evening look", "Capture back and three-quarter renders of the wrap skirt", "Book a toile fitting to check breathability and drape"],
  };
  return {
    run: runBase({
      id: "specimen-check-run",
      kind: "brief_check",
      designId: null,
      versionId: null,
      briefId: "specimen-brief",
      steps: steps(8)
        .filter((s) => s.key !== "views")
        .map((s) =>
          s.key === "context"
            ? { ...s, detail: '{"versions":2,"items":5}' }
            : s.key === "dispatch"
              ? { ...s, detail: '{"effort":"low"}' }
              : s.key === "references"
                ? { ...s, detail: '{"dropped":1}' }
                : s,
        ),
      output: check,
      dropped: [{ path: "items[4]", reason: "uncited_status:c-silhouette" }],
    }),
    queuePosition: null,
    context: checkContext,
    proposals: [],
    pinned: [],
    retryAt: null,
    people: [],
  };
}

/* ------------------------------------------------------------------ */
/* Colour story (garment builder)                                      */
/* ------------------------------------------------------------------ */

export const storyGarment = {
  id: "shirt-classic",
  parts: [
    { id: "p0-body", name: "body", baseColor: null },
    { id: "p1-collar", name: "collar", baseColor: null },
    { id: "p2-buttons", name: "buttons", baseColor: "#c08a2e" },
  ],
};

export const storyState: DesignState = {
  ...baseState,
  base: { assetId: "specimen-shirt", blobHash: HASH },
  parts: { "p0-body": { material: "linen", color: "#c9bba4" } },
};

export function storyDetail(): AiRunDetail {
  const fabric = (id: string, name: string) => [id, { name, thumbnail: `/library/materials/${id}/thumbnail.webp`, color: "#ffffff", tintable: true }] as const;
  const context: AiContextSummary = {
    kind: "colour_story",
    garment: { id: "shirt-classic", name: "Checked button-down shirt" },
    brief: { id: "specimen-brief", title: "Resort 2028", house: "Maison Aral" },
    parts: 3,
    fabrics: 3,
    colours: 4,
    partNames: { "p0-body": "Body", "p1-collar": "Collar", "p2-buttons": "Buttons" },
    fabricInfo: Object.fromEntries([fabric("linen", "Blue linen"), fabric("cotton-poplin", "Stretch poplin"), fabric("wool-herringbone", "Wool herringbone")]),
    colourInfo: {
      "brief-1": { hex: "#c9bba4", source: "brief", name: "Concrete sand" },
      "brief-2": { hex: "#a5533b", source: "brief", name: "Brick terracotta" },
      "brief-3": { hex: "#4f8f8b", source: "brief", name: "Mosaic teal" },
      "brief-4": { hex: "#253455", source: "brief", name: "Indigo night" },
    },
  };
  const output = {
    options: [
      {
        id: "o1",
        name: "Brick beneath sand",
        reason: "Sand herringbone with a brick poplin collar: warm, quiet, and on the brief's palette.",
        parts: [
          { partId: "p0-body", fabricId: "wool-herringbone", colourId: "brief-1" },
          { partId: "p1-collar", fabricId: "cotton-poplin", colourId: "brief-2" },
          { partId: "p2-buttons", fabricId: null, colourId: "brief-2" },
        ],
      },
      {
        id: "o2",
        name: "Sun-faded mosaic",
        reason: "Mosaic teal linen, a sand collar to frame it and indigo buttons down the front.",
        parts: [
          { partId: "p0-body", fabricId: "linen", colourId: "brief-3" },
          { partId: "p1-collar", fabricId: "cotton-poplin", colourId: "brief-1" },
          { partId: "p2-buttons", fabricId: null, colourId: "brief-4" },
        ],
      },
    ],
  };
  return {
    run: runBase({
      id: "specimen-story-run",
      kind: "colour_story",
      projectId: null,
      designId: null,
      versionId: null,
      briefId: "specimen-brief",
      steps: steps(8)
        .filter((x) => x.key !== "views")
        .map((x) =>
          x.key === "context" ? { ...x, detail: '{"parts":3,"fabrics":14,"colours":16}' } : x.key === "dispatch" ? { ...x, detail: '{"effort":"low"}' } : x,
        ),
      output,
      finishedAt: at(15),
    }),
    queuePosition: null,
    context,
    proposals: [],
    pinned: [],
    retryAt: null,
    people: [],
  };
}

/* ------------------------------------------------------------------ */
/* Garment proposal (Create a design)                                  */
/* ------------------------------------------------------------------ */

export function proposalDetail(): AiRunDetail {
  const fabric = (id: string, name: string) => [id, { name, thumbnail: `/library/materials/${id}/thumbnail.webp`, color: "#ffffff", tintable: true }] as const;
  const context: AiContextSummary = {
    kind: "garment_proposal",
    description: "An oversized contemporary Uzbek streetwear jacket with a stand collar, long sleeves, dark denim and contrasting adras textile panels.",
    brief: null,
    fabrics: 14,
    fabricInfo: Object.fromEntries([fabric("denim", "Denim"), fabric("floral-jacquard", "Floral jacquard")]),
    reference: false,
  };
  const output = {
    spec: {
      type: "jacket" as const,
      body: { length: 66, ease: 32, flare: 0, shoulderDrop: 6 },
      neckline: "stand" as const,
      sleeve: { length: 62, width: 12, cuff: "band" as const },
      closure: "zip" as const,
      hem: "straight" as const,
      pockets: { chest: "none" as const, hip: "welt" as const },
      panels: { yoke: false, side: true, sleeveStripe: false, edgeTrim: false },
    },
    look: [
      { region: "body" as const, fabricId: "denim", colour: "#192941" },
      { region: "sleeves" as const, fabricId: "denim", colour: "#192941" },
      { region: "collar" as const, fabricId: "denim", colour: "#192941" },
      { region: "side-panels" as const, fabricId: "floral-jacquard", colour: "#c69536" },
    ],
    notes: [
      "The oversized jacket has 32 cm of chest ease, a stand collar and 62 cm sleeves.",
      "Adras is unavailable in the library. Saffron floral jacquard gives the side panels contrast against dark indigo denim.",
    ],
  };
  return {
    run: runBase({
      id: "specimen-proposal-run",
      kind: "garment_proposal",
      projectId: null,
      designId: null,
      versionId: null,
      steps: steps(8).map((x) => (x.key === "views" ? { ...x, detail: '{"count":0}' } : x.key === "dispatch" ? { ...x, detail: '{"effort":"low"}' } : x)),
      output,
      finishedAt: at(15),
    }),
    queuePosition: null,
    context,
    proposals: [],
    pinned: [],
    retryAt: null,
    people: [],
  };
}
