/**
 * AI contracts. Runs are real jobs executed by the local Codex bridge (docs/architecture.md §6).
 * Output schemas below are validated with zod AFTER Codex's own JSON-Schema enforcement, then
 * references are validated against real data (part ids, material ids, evidence ids).
 * OWNER: lead. The ai session may propose refinements; UI sessions consume.
 */
import { z } from "zod";
import { CHEST_POCKETS, CLOSURES, CUFFS, GARMENT_REGIONS, GARMENT_TYPES, HEMS, HIP_POCKETS, NECKLINES } from "./garment";
import { PROJECT_ROLES } from "./roles";
import { STANDARD_VIEWS, designStatePatchSchema } from "./design-state";

export const AI_RUN_KINDS = ["creative_review", "project_plan", "talent_match", "change_note", "brief_check", "colour_story", "garment_proposal"] as const;
export type AiRunKind = (typeof AI_RUN_KINDS)[number];

export const AI_RUN_STATUSES = ["queued", "running", "succeeded", "failed", "cancelled"] as const;
export type AiRunStatus = (typeof AI_RUN_STATUSES)[number];

/** Real steps, emitted as they happen. `key` is an i18n key under messages/<locale>/ai.json → steps.<key>. */
export const AI_STEP_KEYS = [
  "context", // context assembled from project/design/version/brief
  "views", // rendered views attached
  "dispatch", // codex process started
  "reasoning", // model is reasoning (from codex JSONL events)
  "output", // model returned structured output
  "schema", // zod schema validation
  "references", // ids validated against real data
  "persist", // results stored
] as const;
export type AiStepKey = (typeof AI_STEP_KEYS)[number];

export interface AiRunStep {
  key: AiStepKey;
  status: "active" | "done" | "failed";
  at: string; // ISO
  /**
   * Optional factual detail as a JSON-encoded params object (language-neutral), rendered by the UI through
   * ICU messages in messages/<locale>/ai.json → steps.<key>.detail, e.g. '{"count":4,"size":1024}' (D-ai).
   */
  detail?: string;
}

/* ------------------------------------------------------------------ */
/* Creative Director                                                   */
/* ------------------------------------------------------------------ */

export const CREATIVE_CRITERIA = [
  "colour_harmony",
  "composition",
  "brand_alignment",
  "collection_consistency",
  "creative_direction",
  "brief_compliance",
] as const;

export const creativeReviewSchema = z
  .object({
    summary: z.string().max(1500),
    scores: z
      .array(
        z
          .object({
            /** One of CREATIVE_CRITERIA or a brief evaluation-criterion id. */
            criterionId: z.string(),
            label: z.string(),
            score: z.number().int().min(1).max(5),
            rationale: z.string().max(700),
          })
          .strict(),
      )
      .max(14),
    observations: z
      .array(
        z
          .object({
            id: z.string(),
            kind: z.enum(["strength", "issue", "question"]),
            title: z.string().max(140),
            detail: z.string().max(900),
            /** Must be a part id from the asset manifest, or null for whole-look remarks. */
            partId: z.string().nullable(),
            view: z.enum(STANDARD_VIEWS).nullable(),
            severity: z.enum(["low", "medium", "high"]).nullable(),
          })
          .strict(),
      )
      .max(16),
    proposals: z
      .array(
        z
          .object({
            id: z.string(),
            title: z.string().max(140),
            rationale: z.string().max(700),
            expectedEffect: z.string().max(300),
            patch: designStatePatchSchema,
          })
          .strict(),
      )
      .max(6),
    /** Points that need physical sampling / technical validation — explicitly outside a visual review. */
    outOfScope: z.array(z.string().max(300)).max(6),
  })
  .strict();
export type CreativeReview = z.infer<typeof creativeReviewSchema>;

/* ------------------------------------------------------------------ */
/* Project Architect                                                   */
/* ------------------------------------------------------------------ */

export const projectPlanSchema = z
  .object({
    title: z.string().max(140),
    summary: z.string().max(1200),
    roles: z
      .array(
        z
          .object({
            role: z.enum(PROJECT_ROLES),
            count: z.number().int().min(1).max(6),
            responsibility: z.string().max(400),
            why: z.string().max(400),
          })
          .strict(),
      )
      .min(1)
      .max(9),
    milestones: z
      .array(
        z
          .object({
            key: z.string(),
            title: z.string().max(140),
            dueInDays: z.number().int().min(0).max(365),
            deliverables: z.array(z.string().max(200)).max(8),
          })
          .strict(),
      )
      .min(1)
      .max(10),
    tasks: z
      .array(
        z
          .object({
            key: z.string(),
            title: z.string().max(140),
            description: z.string().max(600),
            role: z.enum(PROJECT_ROLES),
            milestoneKey: z.string(),
            dependsOn: z.array(z.string()).max(6),
          })
          .strict(),
      )
      .min(1)
      .max(40),
    evaluationCriteria: z
      .array(
        z
          .object({
            key: z.string(),
            name: z.string().max(120),
            description: z.string().max(400),
            weight: z.number().min(0).max(100),
          })
          .strict(),
      )
      .min(1)
      .max(8),
    deliverables: z.array(z.string().max(200)).max(12),
    risks: z.array(z.string().max(300)).max(8),
    questionsForBrand: z.array(z.string().max(300)).max(8),
  })
  .strict();
export type ProjectPlan = z.infer<typeof projectPlanSchema>;

/* ------------------------------------------------------------------ */
/* Talent Intelligence                                                 */
/* ------------------------------------------------------------------ */

export const talentMatchSchema = z
  .object({
    recommendations: z
      .array(
        z
          .object({
            userId: z.string(),
            fit: z.enum(["strong", "promising", "partial"]),
            summary: z.string().max(600),
            /** Every reason must cite at least one evidence id belonging to this user. */
            reasons: z
              .array(z.object({ claim: z.string().max(300), evidenceIds: z.array(z.string()).min(1) }).strict())
              .min(1)
              .max(6),
            gaps: z.array(z.string().max(300)).max(4),
          })
          .strict(),
      )
      .max(12),
    method: z.string().max(600),
  })
  .strict();
export type TalentMatch = z.infer<typeof talentMatchSchema>;

/* ------------------------------------------------------------------ */
/* Change note (narrate a deterministic diff into an editable design note) */
/* ------------------------------------------------------------------ */

export const changeNoteSchema = z.object({ note: z.string().max(600) }).strict();
export type ChangeNote = z.infer<typeof changeNoteSchema>;

/* ------------------------------------------------------------------ */
/* Brief check (pre-submission compliance checklist, D-017)           */
/* ------------------------------------------------------------------ */

/**
 * Each requirement / deliverable / criterion of the brief vs the team's submission package (signed-off versions,
 * previews, credits). `met` and `partly` must cite at least one version id from the package (validated); the
 * checklist is advisory — it never blocks a submission and never creates evidence.
 */
export const briefCheckSchema = z
  .object({
    summary: z.string().max(1200),
    items: z
      .array(
        z
          .object({
            id: z.string(),
            kind: z.enum(["requirement", "deliverable", "criterion"]),
            /** The brief's own wording of the item. */
            text: z.string().max(400),
            status: z.enum(["met", "partly", "not_evidenced"]),
            rationale: z.string().max(600),
            versionIds: z.array(z.string()).max(8),
          })
          .strict(),
      )
      .max(30),
    /** What the team could add before submitting. */
    missing: z.array(z.string().max(300)).max(10),
  })
  .strict();
export type BriefCheck = z.infer<typeof briefCheckSchema>;

/* ------------------------------------------------------------------ */
/* Colour story (garment builder, D-022: AI inside the creation flow)  */
/* ------------------------------------------------------------------ */

/**
 * 2–3 short options for styling a base garment in the builder: per part, a library fabric and a colour from the
 * builder's colour set or the brief's palette, referenced by id (validated). Applied only when the person keeps one;
 * nothing is saved until the piece is created.
 */
export const colourStorySchema = z
  .object({
    options: z
      .array(
        z
          .object({
            id: z.string(),
            name: z.string().max(40),
            reason: z.string().max(160),
            parts: z
              .array(z.object({ partId: z.string(), fabricId: z.string().nullable(), colourId: z.string().nullable() }).strict())
              .min(1)
              .max(8),
          })
          .strict(),
      )
      .min(1)
      .max(3),
  })
  .strict();
export type ColourStory = z.infer<typeof colourStorySchema>;

/* ------------------------------------------------------------------ */
/* Garment proposal (Fashion Design System, D-023 · FDS brief §13)     */
/* ------------------------------------------------------------------ */

/**
 * A designer's description (+ optional reference image, + brief) → a proposed GarmentSpec for the parametric engine,
 * a fabric/colour per region from the library, and short notes on what was mapped and what is not supported.
 * Numbers are plain here on purpose: the server adds `v`, runs normalizeGarmentSpec (clamps ranges, fixes options per
 * type), parses with garmentSpecSchema and requires garmentIssues = []; every repair is listed. `look` is an array
 * (strict structured outputs cannot take a partial record); the UI turns it into a region map.
 */
export const garmentProposalSchema = z
  .object({
    spec: z
      .object({
        type: z.enum(GARMENT_TYPES),
        body: z.object({ length: z.number(), ease: z.number(), flare: z.number(), shoulderDrop: z.number() }).strict(),
        neckline: z.enum(NECKLINES),
        sleeve: z.object({ length: z.number(), width: z.number(), cuff: z.enum(CUFFS) }).strict(),
        closure: z.enum(CLOSURES),
        hem: z.enum(HEMS),
        pockets: z.object({ chest: z.enum(CHEST_POCKETS), hip: z.enum(HIP_POCKETS) }).strict(),
        panels: z.object({ yoke: z.boolean(), side: z.boolean(), sleeveStripe: z.boolean(), edgeTrim: z.boolean() }).strict(),
      })
      .strict(),
    look: z
      .array(z.object({ region: z.enum(GARMENT_REGIONS), fabricId: z.string().nullable(), colour: z.string().nullable() }).strict())
      .max(15),
    notes: z.array(z.string().max(160)).max(6),
  })
  .strict();
export type GarmentProposal = z.infer<typeof garmentProposalSchema>;
