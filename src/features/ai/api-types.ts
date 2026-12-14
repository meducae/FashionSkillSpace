/**
 * Isomorphic request schemas and response shapes of /api/ai/** (owned by atelier-ai). Route handlers
 * validate with these schemas; the AI components type their fetches with them. No server imports here.
 */
import { z } from "zod";
import type { AiProposalDTO, AiRunDTO, EvidenceKind, UserSummary } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { designStateSchema, type DesignState, type DesignStatePatch, type PartOverride, type StandardView } from "@/contracts/design-state";

const id = z.string().trim().min(1).max(80);

export const creativeReviewRequestSchema = z
  .object({
    kind: z.literal("creative_review"),
    versionId: id,
    /** Optional focus question from the team ("Does the lining fight the shell?"). */
    focus: z.string().trim().max(400).optional(),
    /** Optional part the team has selected in the viewport. */
    focusPartId: z.string().trim().max(80).optional(),
    /** Attach the version's rendered views (default true). False → a text-only review. */
    withViews: z.boolean().optional(),
    /** Review against the project's brief (default true). False → a general creative review. */
    withBrief: z.boolean().optional(),
    /** The 3D engine's verdict: the dress form fits this garment (ViewportApi.hasFittedMannequin). Unknown → no form. */
    mannequinFits: z.boolean().optional(),
  })
  .strict();

export const projectPlanRequestSchema = z
  .object({
    kind: z.literal("project_plan"),
    briefId: id,
    /** "Regenerate with instructions". */
    instructions: z.string().trim().max(800).optional(),
    previousRunId: id.optional(),
  })
  .strict();

export const talentMatchRequestSchema = z
  .object({
    kind: z.literal("talent_match"),
    briefId: id,
    candidateIds: z.array(id).min(1).max(12),
  })
  .strict();

export const changeNoteRequestSchema = z
  .object({
    kind: z.literal("change_note"),
    designId: id,
    baseVersionId: id.nullable(),
    state: designStateSchema,
    /** The author's one-line "why" from the save dialog. */
    intent: z.string().trim().max(300).optional(),
    /** Notes this version answers ("answers note #N" in the save dialog). */
    addressesNoteIds: z.array(id).max(12).optional(),
  })
  .strict();

export const briefCheckRequestSchema = z
  .object({
    kind: z.literal("brief_check"),
    projectId: id,
    /** The versions the team intends to submit; default: the line head of every piece. */
    versionIds: z.array(id).min(1).max(12).optional(),
    /** The submission statement as currently typed (not yet saved). */
    statement: z.string().trim().max(2000).optional(),
  })
  .strict();

/** Garment builder (/create): the base garment and its current, unsaved look. No project and no version exist yet. */
export const colourStoryRequestSchema = z
  .object({
    kind: z.literal("colour_story"),
    /** Library garment id ("shirt-classic"); the state's base must be that garment's current file. */
    garmentId: id,
    state: designStateSchema,
    /** Started from a brief (?brief=): its palette leads the stories. */
    briefId: id.optional(),
  })
  .strict();

/** "Create a design" (/create): the designer's description (+ a brief). The proposal is shown, never saved by the AI. */
export const garmentProposalRequestSchema = z
  .object({
    kind: z.literal("garment_proposal"),
    description: z.string().trim().min(3).max(600),
    briefId: id.optional(),
    /** A reference image the requester uploaded (POST /api/ai/references). */
    referenceHash: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  })
  .strict();

export const aiRunRequestSchema = z.discriminatedUnion("kind", [
  creativeReviewRequestSchema,
  projectPlanRequestSchema,
  talentMatchRequestSchema,
  changeNoteRequestSchema,
  briefCheckRequestSchema,
  colourStoryRequestSchema,
  garmentProposalRequestSchema,
]);
export type AiRunRequest = z.infer<typeof aiRunRequestSchema>;
export type CreativeReviewRequest = z.infer<typeof creativeReviewRequestSchema>;
export type ProjectPlanRequest = z.infer<typeof projectPlanRequestSchema>;
export type TalentMatchRequest = z.infer<typeof talentMatchRequestSchema>;
export type ChangeNoteRequest = z.infer<typeof changeNoteRequestSchema>;
export type BriefCheckRequest = z.infer<typeof briefCheckRequestSchema>;
export type ColourStoryRequest = z.infer<typeof colourStoryRequestSchema>;
export type GarmentProposalRequest = z.infer<typeof garmentProposalRequestSchema>;

export const acceptProposalSchema = z.object({ note: z.string().trim().min(1).max(600).optional() }).strict();
export const rejectProposalSchema = z.object({ reason: z.string().trim().max(400).optional() }).strict();
/** Undo an applied suggestion: restores the reviewed version as a NEW version on the same line (history is kept). */
export const undoProposalSchema = z.object({ note: z.string().trim().min(1).max(600) }).strict();

const vec3 = z.tuple([z.number(), z.number(), z.number()]);
export const pinObservationSchema = z
  .object({
    anchor: z
      .object({
        partId: z.string().max(80).nullable(),
        accessoryId: z.string().max(80).nullable().optional(),
        position: vec3,
        normal: vec3,
        view: z.object({ position: vec3, target: vec3, fov: z.number().min(10).max(90) }).strict().nullable(),
      })
      .strict()
      .nullable()
      .optional(),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Responses                                                           */
/* ------------------------------------------------------------------ */

/** What the AI saw, summarised as chips (computed from the persisted context, not re-queried). */
export type AiContextSummary =
  | {
      kind: "creative_review";
      piece: { title: string; category: string };
      version: { id: string; number: number };
      brief: { id: string; title: string; house: string } | null;
      criteria: { standard: number; brief: number };
      parts: number;
      changes: number;
      fabrics: number;
      notes: number;
      decisions: number;
      otherPieces: number;
      views: { view: StandardView; url: string }[];
      focus: string | null;
      focusPart: { id: string; name: string } | null;
      /** part id → display name (asset manifest), for chips and change lists. */
      partNames: Record<string, string>;
      /** fabric id → name in the run's locale (library). */
      fabricNames: Record<string, string>;
      /** accessory placement id → display name. */
      accessoryNames: Record<string, string>;
      /** The project's brief even when the person left it out of this review (so the composer can offer it back). */
      briefAvailable?: { id: string; title: string; house: string } | null;
      /** The version's rendered views even when the person chose a text-only review. */
      availableViews?: { view: StandardView; url: string }[];
      /** Each part's look in the reviewed version: its override and the colour authored in the garment file. */
      looks?: Record<string, { override: PartOverride | null; authoredColor: string | null }>;
      /** Library fabrics: swatch thumbnail, default colour and whether a colour tints them (engine rule). */
      fabricInfo?: Record<string, { thumbnail: string; color: string; tintable: boolean }>;
    }
  | {
      kind: "project_plan";
      brief: { id: string; title: string; house: string; status: string };
      criteria: number;
      requiredRoles: number;
      daysToDeadline: number | null;
      instructions: string | null;
      revisionOf: string | null;
    }
  | {
      kind: "talent_match";
      brief: { id: string; title: string; house: string };
      candidates: number;
      evidence: number;
      /** Candidate ids in the order the house's search returned them. */
      candidateIds: string[];
      /** Evidence items the model was shown (house-visible), for citation chips. */
      evidenceIndex: Record<string, AiEvidenceRef>;
    }
  | {
      kind: "change_note";
      changes: number;
      baseVersion: number | null;
    }
  | {
      kind: "brief_check";
      brief: { id: string; title: string; house: string };
      versions: number;
      items: number;
      /** Every checklist item of the brief (ids r1…, d1…, criterion ids), so unchecked items stay visible. */
      checklist: { id: string; kind: "requirement" | "deliverable" | "criterion"; text: string }[];
      /** version id → "V7 · Column dress" for the citation chips. */
      versionLabels: Record<string, string>;
    }
  | {
      kind: "colour_story";
      garment: { id: string; name: string };
      brief: { id: string; title: string; house: string } | null;
      parts: number;
      fabrics: number;
      colours: number;
      /** part id → display name. */
      partNames: Record<string, string>;
      /** Library fabrics: name, swatch thumbnail, default colour and whether a colour tints them. */
      fabricInfo: Record<string, { name: string; thumbnail: string; color: string; tintable: boolean }>;
      /** Colour id → hex: the builder's set ("sand"; name from create.colours) and the brief's palette ("brief-1"). */
      colourInfo: Record<string, { hex: string; source: "builder" | "brief"; name: string | null }>;
    }
  | {
      kind: "garment_proposal";
      /** The designer's words, as sent. */
      description: string;
      brief: { id: string; title: string; house: string } | null;
      fabrics: number;
      fabricInfo: Record<string, { name: string; thumbnail: string; color: string; tintable: boolean }>;
      /** A reference image was attached. */
      reference: boolean;
    };

export interface AiEvidenceRef {
  userId: string;
  kind: EvidenceKind;
  role: ProjectRole;
  /** From a project the house cannot open: project and statement hidden, the proof itself counts. */
  redacted: boolean;
  project: string | null;
  brief: { title: string; house: string } | null;
  verifiedBy: ProjectRole | null;
  date: string;
}

export interface AiProposalView extends AiProposalDTO {
  order: number;
  patch: DesignStatePatch;
  changedPartIds: string[];
  /** Base state + patch (validated at creation); null if the base version can no longer be read. */
  previewState: DesignState | null;
  /** Number of the reviewed version (V7) and of the version created on acceptance (V8). */
  baseVersionNumber: number | null;
  resultingVersionNumber: number | null;
  /** The applied version is still the head of its line (Undo is possible). */
  resultingIsHead: boolean;
  /** Number of the version that undid this suggestion (a restore of the reviewed version), if any. */
  undoneVersionNumber: number | null;
}

export interface AiPinnedObservation {
  observationId: string;
  noteId: string;
  noteNumber: number;
}

export interface AiRunDetail {
  run: AiRunDTO;
  /** 0 = running now, n = waiting behind n−1 runs, null = not queued. */
  queuePosition: number | null;
  context: AiContextSummary | null;
  proposals: AiProposalView[];
  pinned: AiPinnedObservation[];
  /** When a usage-limited run makes sense to retry (ISO), if known. */
  retryAt: string | null;
  /** Talent runs: the candidates (public profile summaries), so names render without another request. */
  people: UserSummary[];
}

export interface AiHealth {
  status: "available" | "unavailable";
  /** Why AI is unavailable (error code from messages/<locale>/ai.json → errors.*). */
  reason: string | null;
  retryAt: string | null;
  binary: { present: boolean; version: string | null };
  auth: { state: "signed_in" | "signed_out" | "unknown"; link: "linked" | "missing" | "diverged" | "unknown" };
  model: string;
  queue: { running: number; waiting: number; concurrency: number };
  /** Measured from real runs in this database (median of the last successful runs per kind). */
  latency: { kind: AiRunDTO["kind"]; effort: string; medianMs: number; runs: number }[];
  checkedAt: string;
}
