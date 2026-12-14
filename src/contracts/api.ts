/**
 * API input contracts — zod schemas for every mutation, shared by UI forms (client) and route handlers
 * (server). Client-importable: zod + contract imports only. OWNER: atelier-platform.
 *
 * Endpoint ↔ schema map lives in docs/api.md. Error codes: messages/<locale>/errors.json.
 */
import { z } from "zod";
import { projectPlanSchema } from "./ai";
import { designStateSchema, STANDARD_VIEWS, vec3, cameraPoseSchema } from "./design-state";
import type { UserSummary } from "./domain";
import { CAPABILITIES, PROJECT_ROLES, type ProjectRole } from "./roles";
import { SKILLS } from "./skills";

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export const idSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/, "invalid id");
export const blobHashSchema = z.string().regex(/^[a-f0-9]{64}$/, "expected sha256 hex");
export const roleSchema = z.enum(PROJECT_ROLES);
export const skillSchema = z.enum(SKILLS);
export const localeSchema = z.enum(["uz", "ru", "en"]);
const text = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => z.string().trim().min(1).max(max);
const isoDate = z.iso.datetime({ offset: true });

export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9_-]{1,28})[a-z0-9]$/;
export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(HANDLE_RE, "3–30 characters: a–z, 0–9, - and _ (starting and ending with a letter or digit)");
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const passwordSchema = z.string().min(10, "at least 10 characters").max(200);

const DUMMY_ORIGIN = "http://atelier.invalid";

/**
 * Normalise a same-origin relative path for ?next= redirects, or return null when it could leave the site.
 * Rejects protocol-relative ("//evil"), backslashes, encoded slashes/backslashes (%2f, %5c), absolute URLs and control
 * characters, then resolves against a dummy origin and re-checks the NORMALISED result: dot segments
 * ("/.//evil", "/a/..//evil", "/%2e//evil") collapse to "//evil", which a browser would follow off-site.
 * Returns the normalised path (+ query + hash), so callers never redirect to the raw input.
 */
export function sameOriginPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  if (/%(?:2f|5c)/i.test(value.slice(1))) return null;
  let url: URL;
  try {
    url = new URL(value, DUMMY_ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== DUMMY_ORIGIN) return null;
  const path = `${url.pathname}${url.search}${url.hash}`;
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  return path;
}

/** A same-origin relative path for ?next= redirects ("/studio", never "//evil.com" or "https://…"); outputs the normalised path. */
export const nextPathSchema = z
  .string()
  .max(512)
  .refine((v) => sameOriginPath(v) !== null, { message: "must be a same-origin path" })
  .transform((v) => sameOriginPath(v) as string);

export function safeNextPath(value: unknown, fallback = "/studio"): string {
  return sameOriginPath(value) ?? fallback;
}

export const annotationAnchorSchema = z
  .object({
    partId: z.string().min(1).max(96).nullable(),
    accessoryId: z.string().min(1).max(64).nullable().optional(),
    position: vec3,
    normal: vec3,
    /** Camera pose when the pin was placed; may be omitted (treated as null). */
    view: cameraPoseSchema.nullable().default(null),
  })
  .strict();

/** Only http(s) links (no javascript:, data:, …). */
export const httpUrlSchema = z
  .url({ protocol: /^https?$/ })
  .max(400);
/** A same-origin path ("/images/…") or an http(s) URL. */
export const imageUrlSchema = z.union([
  z.string().max(400).regex(/^\/(?!\/)[A-Za-z0-9._~\-/%]*$/, "expected a same-origin path"),
  httpUrlSchema,
]);
const linkSchema = z.object({ label: requiredText(60), url: httpUrlSchema }).strict();

/* ------------------------------------------------------------------ */
/* Auth & profile                                                      */
/* ------------------------------------------------------------------ */

export const signInInput = z.object({ email: emailSchema, password: z.string().min(1).max(200) }).strict();
export type SignInInput = z.infer<typeof signInInput>;

export const signUpInput = z
  .object({
    name: requiredText(80),
    handle: handleSchema,
    email: emailSchema,
    password: passwordSchema,
    primaryRole: roleSchema,
  })
  .strict();
export type SignUpInput = z.infer<typeof signUpInput>;

export const demoSignInInput = z.object({ handle: handleSchema }).strict();
export type DemoSignInInput = z.infer<typeof demoSignInInput>;

export const updateProfileInput = z
  .object({
    name: requiredText(80).optional(),
    headline: text(140).nullable().optional(),
    location: text(80).nullable().optional(),
    bio: text(2000).nullable().optional(),
    disciplines: z.array(requiredText(40)).max(12).optional(),
    links: z.array(linkSchema).max(8).optional(),
    locale: localeSchema.optional(),
    primaryRole: roleSchema.optional(),
  })
  .strict();
export type UpdateProfileInput = z.infer<typeof updateProfileInput>;

/* ------------------------------------------------------------------ */
/* Projects, members, invitations, tasks                               */
/* ------------------------------------------------------------------ */

export const projectVisibilitySchema = z.enum(["private", "brief", "public"]);

export const createProjectInput = z
  .object({
    title: requiredText(120),
    description: text(2000).default(""),
    visibility: projectVisibilitySchema.default("private"),
    briefId: idSchema.nullable().default(null),
    myRoles: z.array(roleSchema).min(1).max(4),
  })
  .strict();
export type CreateProjectInput = z.input<typeof createProjectInput>;

/**
 * GET /api/projects/:id/reviewers: the people the viewer can ask for a review, by the server's own rule (members whose
 * role approves work; for a brief project, staff of the house that issued the brief while the project is visible to them).
 */
export interface ReviewerOptionDTO {
  user: UserSummary;
  via: "member" | "house";
  /** Project roles for members; empty for house staff. */
  roles: ProjectRole[];
  house: { id: string; name: string } | null;
}

/** GET /api/projects?can=design.create,design.edit — only projects where the viewer holds every listed capability. */
export const myProjectsQuery = z
  .object({
    can: z
      .string()
      .max(200)
      .transform((v) => v.split(",").map((c) => c.trim()).filter(Boolean))
      .pipe(z.array(z.enum(CAPABILITIES)).max(8))
      .optional(),
  })
  .strict();
export type MyProjectsQuery = z.input<typeof myProjectsQuery>;

export const updateProjectInput = z
  .object({
    title: requiredText(120).optional(),
    description: text(2000).optional(),
    visibility: projectVisibilitySchema.optional(),
    status: z.enum(["active", "archived"]).optional(),
    coverUrl: imageUrlSchema.nullable().optional(),
  })
  .strict();
export type UpdateProjectInput = z.infer<typeof updateProjectInput>;

export const inviteMemberInput = z
  .object({ userId: idSchema, roles: z.array(roleSchema).min(1).max(4), message: text(600).default("") })
  .strict();
export type InviteMemberInput = z.input<typeof inviteMemberInput>;

export const updateMemberInput = z.object({ roles: z.array(roleSchema).min(1).max(4) }).strict();
export type UpdateMemberInput = z.infer<typeof updateMemberInput>;

export const updateTaskInput = z
  .object({
    status: z.enum(["todo", "doing", "review", "done"]).optional(),
    assigneeId: idSchema.nullable().optional(),
  })
  .strict();
export type UpdateTaskInput = z.infer<typeof updateTaskInput>;

export const presenceInput = z
  .object({ designId: idSchema.nullable(), versionId: idSchema.nullable() })
  .strict();
export type PresenceInput = z.infer<typeof presenceInput>;

/* ------------------------------------------------------------------ */
/* Designs, versions, alternatives, drafts                             */
/* ------------------------------------------------------------------ */

export const createDesignInput = z
  .object({
    title: requiredText(120),
    category: requiredText(40),
    assetId: idSchema,
    /**
     * The configured garment (garment builder, D-022): V1 is exactly this state. `base` must be `assetId` with its
     * current blob hash. Omit it to start from the template default.
     */
    state: designStateSchema.optional(),
  })
  .strict();
export type CreateDesignInput = z.infer<typeof createDesignInput>;

export const versionCreditInput = z
  .object({ userId: idSchema, role: roleSchema, contribution: text(280).default("") })
  .strict();

export const versionPreviewInput = z
  .object({
    view: z.enum(STANDARD_VIEWS),
    hash: blobHashSchema,
    width: z.number().int().min(16).max(8192),
    height: z.number().int().min(16).max(8192),
  })
  .strict();
export type VersionPreviewInput = z.infer<typeof versionPreviewInput>;

export const createVersionInput = z
  .object({
    alternativeId: idSchema,
    /** The version the edit started from; must still be the alternative's head (else 409 version_conflict). */
    parentVersionId: idSchema.nullable(),
    state: designStateSchema,
    note: text(2000),
    credits: z.array(versionCreditInput).max(16).default([]),
    previews: z.array(versionPreviewInput).max(6).default([]),
  })
  .strict();
export type CreateVersionInput = z.input<typeof createVersionInput>;

export const restoreVersionInput = z
  .object({ alternativeId: idSchema, parentVersionId: idSchema.nullable(), note: text(2000).default("") })
  .strict();
export type RestoreVersionInput = z.input<typeof restoreVersionInput>;

export const attachPreviewsInput = z.object({ previews: z.array(versionPreviewInput).min(1).max(6) }).strict();
export type AttachPreviewsInput = z.infer<typeof attachPreviewsInput>;

export const alternativeKindSchema = z.enum(["colourway", "fabrication", "silhouette", "styling"]);

export const createAlternativeInput = z
  .object({ name: requiredText(80), kind: alternativeKindSchema, fromVersionId: idSchema })
  .strict();
export type CreateAlternativeInput = z.infer<typeof createAlternativeInput>;

export const adoptAlternativeInput = z
  .object({ expectedLineHeadId: idSchema.nullable(), note: text(2000).default("") })
  .strict();
export type AdoptAlternativeInput = z.input<typeof adoptAlternativeInput>;

export const saveDraftInput = z
  .object({ state: designStateSchema, baseVersionId: idSchema.nullable() })
  .strict();
export type SaveDraftInput = z.infer<typeof saveDraftInput>;

/* ------------------------------------------------------------------ */
/* Notes and sign-off                                                  */
/* ------------------------------------------------------------------ */

export const createNoteInput = z
  .object({
    kind: z.enum(["note", "fit"]).default("note"),
    body: requiredText(4000),
    anchor: annotationAnchorSchema.nullable().default(null),
    versionId: idSchema.nullable().default(null),
    parentId: idSchema.nullable().default(null),
    reviewId: idSchema.nullable().default(null),
  })
  .strict();
export type CreateNoteInput = z.input<typeof createNoteInput>;

export const repinNoteInput = z.object({ anchor: annotationAnchorSchema }).strict();
export type RepinNoteInput = z.infer<typeof repinNoteInput>;

export const criterionInput = z
  .object({
    id: z.string().trim().min(1).max(64),
    name: requiredText(120),
    description: text(400).default(""),
    weight: z.number().min(0).max(100),
  })
  .strict();

export const requestReviewInput = z
  .object({
    versionId: idSchema,
    baseVersionId: idSchema.nullable().default(null),
    title: requiredText(140),
    message: text(4000).default(""),
    reviewerIds: z.array(idSchema).min(1).max(6),
    /** Only for projects without a brief; brief projects always use the brief's evaluation criteria. */
    criteria: z.array(criterionInput).max(8).optional(),
  })
  .strict();
export type RequestReviewInput = z.input<typeof requestReviewInput>;

export const decideReviewInput = z
  .object({
    decision: z.enum(["approve", "request_changes", "comment"]),
    criteriaScores: z
      .array(z.object({ criterionId: z.string().min(1).max(64), score: z.number().int().min(1).max(5), note: text(600).default("") }).strict())
      .max(12)
      .default([]),
    summary: requiredText(4000),
  })
  .strict();
export type DecideReviewInput = z.input<typeof decideReviewInput>;

/* ------------------------------------------------------------------ */
/* Briefs, submissions, talent                                         */
/* ------------------------------------------------------------------ */

const brandIdentityInput = z
  .object({
    palette: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).max(12),
    paletteNames: z.array(z.string().trim().max(60)).max(12).optional(),
    values: z.array(requiredText(80)).max(10),
    voice: text(600),
    references: z.array(requiredText(160)).max(12),
  })
  .strict();

export const briefDraftInput = z
  .object({
    brandId: idSchema,
    title: requiredText(140),
    summary: text(1200).default(""),
    creativeDirection: text(4000).default(""),
    targetAudience: text(1200).default(""),
    identity: brandIdentityInput.optional(),
    requirements: z.array(requiredText(300)).max(20).default([]),
    deliverables: z.array(requiredText(200)).max(16).default([]),
    opensAt: isoDate.optional(),
    submissionDeadline: isoDate.optional(),
    reviewDate: isoDate.nullable().optional(),
    requiredRoles: z.array(z.object({ role: roleSchema, count: z.number().int().min(1).max(6) }).strict()).max(9).default([]),
    evaluationCriteria: z.array(criterionInput).max(8).default([]),
    compensation: z
      .object({ kind: z.enum(["paid", "internship", "production", "recognition"]), detail: text(600) })
      .strict()
      .default({ kind: "recognition", detail: "" }),
    ipTerms: text(2000).default(""),
    portfolioPolicy: z.enum(["allowed", "after_decision", "not_allowed"]).default("after_decision"),
    coverUrl: imageUrlSchema.nullable().default(null),
  })
  .strict();
export type BriefDraftInput = z.input<typeof briefDraftInput>;

export const updateBriefInput = briefDraftInput.omit({ brandId: true }).partial().strict();
export type UpdateBriefInput = z.input<typeof updateBriefInput>;

export const publishBriefInput = z
  .object({ plan: projectPlanSchema, aiPlanRunId: idSchema.nullable().default(null) })
  .strict();
export type PublishBriefInput = z.input<typeof publishBriefInput>;

export const briefStatusInput = z.object({ status: z.enum(["reviewing", "closed"]) }).strict();
export type BriefStatusInput = z.infer<typeof briefStatusInput>;

export const submitToBriefInput = z
  .object({ projectId: idSchema, statement: text(4000).default(""), versionIds: z.array(idSchema).min(1).max(12) })
  .strict();
export type SubmitToBriefInput = z.input<typeof submitToBriefInput>;

export const decideSubmissionInput = z
  .object({ status: z.enum(["shortlisted", "selected", "declined"]), feedback: text(4000).default("") })
  .strict();
export type DecideSubmissionInput = z.input<typeof decideSubmissionInput>;

export const shortlistAddInput = z
  .object({ userId: idSchema, note: text(600).default(""), aiRunId: idSchema.nullable().default(null) })
  .strict();
export type ShortlistAddInput = z.input<typeof shortlistAddInput>;

export const briefInvitationInput = z
  .object({ userId: idSchema, roles: z.array(roleSchema).min(1).max(4), message: text(600).default("") })
  .strict();
export type BriefInvitationInput = z.input<typeof briefInvitationInput>;

export const talentQuery = z
  .object({
    role: roleSchema.optional(),
    skill: skillSchema.optional(),
    minBand: z.enum(["emerging", "proficient", "advanced", "distinguished"]).optional(),
    q: z.string().trim().max(80).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(40),
  })
  .strict();
export type TalentQuery = z.input<typeof talentQuery>;

/* ------------------------------------------------------------------ */
/* Proof of Skill: portfolio, mentor verification                      */
/* ------------------------------------------------------------------ */

export const publishPortfolioInput = z
  .object({ versionId: idSchema, title: requiredText(120), statement: text(2000).default("") })
  .strict();
export type PublishPortfolioInput = z.input<typeof publishPortfolioInput>;

export const updatePortfolioInput = z
  .object({ title: requiredText(120).optional(), statement: text(2000).optional() })
  .strict();
export type UpdatePortfolioInput = z.infer<typeof updatePortfolioInput>;

export const reorderPortfolioInput = z.object({ itemIds: z.array(idSchema).min(1).max(60) }).strict();
export type ReorderPortfolioInput = z.infer<typeof reorderPortfolioInput>;

export const mentorVerificationInput = z
  .object({
    projectId: idSchema,
    userId: idSchema,
    skills: z.array(skillSchema).min(1).max(5),
    statement: requiredText(1200),
  })
  .strict();
export type MentorVerificationInput = z.infer<typeof mentorVerificationInput>;
