/**
 * ATELIER 3D database schema (SQLite via better-sqlite3 + Drizzle). OWNER: atelier-platform.
 *
 * Conventions
 * - Ids are opaque text (src/lib/ids.ts `newId(prefix)`); library assets use their catalog id.
 * - Timestamps are ISO-8601 UTC strings (sortable, identical to the DTO format).
 * - JSON columns hold contract-shaped values; they are validated with zod before insert.
 * - `versions`, `review_decisions` and `evidence` are append-only: SQLite triggers (drizzle/0001_*.sql)
 *   abort every UPDATE, and every DELETE unless the seed's maintenance flag is raised inside its own
 *   transaction (never visible to other connections).
 * - Keep imports relative and type-only: drizzle-kit loads this file without the `@/` alias.
 *   The AI session's tables live in src/server/ai/schema.ts (included by drizzle.config.ts).
 */
import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { AssetLicense, AssetKind, AssetManifest } from "../../contracts/asset";
import type { ProjectPlan } from "../../contracts/ai";
import type {
  ActivityDTO,
  AlternativeKind,
  BrandIdentity,
  BriefStatus,
  Criterion,
  EvidenceKind,
  Locale,
  NoteKind,
  ProjectVisibility,
  ReviewStatus,
  VersionCredit,
  VersionOrigin,
} from "../../contracts/domain";
import type { StandardView } from "../../contracts/design-state";
import type { ProjectRole } from "../../contracts/roles";
import type { SkillId } from "../../contracts/skills";
import type { AnnotationAnchor } from "../../contracts/viewport";

const created = () => text("created_at").notNull();
const updated = () => text("updated_at").notNull();
const isSeed = () => integer("is_seed", { mode: "boolean" }).notNull().default(false);
const jsonArray = <T>(name: string) =>
  text(name, { mode: "json" })
    .$type<T[]>()
    .notNull()
    .default(sql`'[]'`);

export type LocalizedString = { en: string; uz: string; ru: string };
export type PortfolioPolicy = "allowed" | "after_decision" | "not_allowed";
export type InvitationStatus = "pending" | "accepted" | "declined" | "withdrawn";
export type SubmissionStatus = "submitted" | "shortlisted" | "selected" | "declined";
export type TaskStatus = "todo" | "doing" | "review" | "done";
export type BlobRefScope = "public" | "project" | "user";
export type CredibilityTier = "house" | "education_partner" | "mentor" | "team_art_director" | "other" | "unestablished" | "critique";

/* ------------------------------------------------------------------ */
/* People, sessions, houses                                            */
/* ------------------------------------------------------------------ */

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    handle: text("handle").notNull(),
    name: text("name").notNull(),
    /** scrypt$N$r$p$salt$hash; null = no password sign-in (seeded personas use demo access). */
    passwordHash: text("password_hash"),
    primaryRole: text("primary_role").$type<ProjectRole>().notNull(),
    headline: text("headline"),
    location: text("location"),
    bio: text("bio"),
    disciplines: jsonArray<string>("disciplines"),
    links: jsonArray<{ label: string; url: string }>("links"),
    avatarUrl: text("avatar_url"),
    locale: text("locale").$type<Locale>().notNull().default("en"),
    /** Non-null → offered as a one-click demo persona (story shown on the sign-in page). */
    demoStory: text("demo_story", { mode: "json" }).$type<LocalizedString>(),
    demoOrder: integer("demo_order"),
    /** Position in the numbered demo path on /signin (1 designer → 2 art director → 3 talent lead). */
    demoStep: integer("demo_step"),
    isSeed: isSeed(),
    createdAt: created(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), uniqueIndex("users_handle_uq").on(t.handle)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** sha256(token) hex — the raw token only ever lives in the cookie. */
    tokenHash: text("token_hash").notNull(),
    createdAt: created(),
    expiresAt: text("expires_at").notNull(),
    lastSeenAt: text("last_seen_at").notNull(),
  },
  (t) => [uniqueIndex("sessions_token_uq").on(t.tokenHash), index("sessions_user_idx").on(t.userId)],
);

export const brands = sqliteTable(
  "brands",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    city: text("city"),
    logoUrl: text("logo_url"),
    coverUrl: text("cover_url"),
    about: text("about").notNull().default(""),
    website: text("website"),
    /** "house" = fashion brand; "education" = education partner (its mentors verify skills). */
    kind: text("kind").$type<"house" | "education">().notNull().default("house"),
    /** Verified organisation (D-012: its reviewers/mentors carry the highest verifier credibility). */
    verified: integer("verified", { mode: "boolean" }).notNull().default(false),
    identity: text("identity", { mode: "json" }).$type<BrandIdentity>().notNull(),
    isSeed: isSeed(),
    createdAt: created(),
  },
  (t) => [uniqueIndex("brands_slug_uq").on(t.slug)],
);

export const brandMembers = sqliteTable(
  "brand_members",
  {
    brandId: text("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title"),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.brandId, t.userId] }), index("brand_members_user_idx").on(t.userId)],
);

/* ------------------------------------------------------------------ */
/* Briefs (brand challenges)                                           */
/* ------------------------------------------------------------------ */

export const briefs = sqliteTable(
  "briefs",
  {
    id: text("id").primaryKey(),
    brandId: text("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    creativeDirection: text("creative_direction").notNull(),
    targetAudience: text("target_audience").notNull(),
    identity: text("identity", { mode: "json" }).$type<BrandIdentity>().notNull(),
    requirements: jsonArray<string>("requirements"),
    deliverables: jsonArray<string>("deliverables"),
    opensAt: text("opens_at").notNull(),
    submissionDeadline: text("submission_deadline").notNull(),
    reviewDate: text("review_date"),
    requiredRoles: jsonArray<{ role: ProjectRole; count: number }>("required_roles"),
    evaluationCriteria: jsonArray<Criterion>("evaluation_criteria"),
    compensation: text("compensation", { mode: "json" })
      .$type<{ kind: "paid" | "internship" | "production" | "recognition"; detail: string }>()
      .notNull(),
    ipTerms: text("ip_terms").notNull(),
    /** Machine-checkable part of the IP terms: when contributors may publish work to their Folio. */
    portfolioPolicy: text("portfolio_policy").$type<PortfolioPolicy>().notNull().default("after_decision"),
    status: text("status").$type<BriefStatus>().notNull(),
    coverUrl: text("cover_url"),
    /** Human-approved plan (edited AI Project Architect output), instantiated for each team project. */
    plan: text("plan", { mode: "json" }).$type<ProjectPlan>(),
    aiPlanRunId: text("ai_plan_run_id"),
    planApprovedById: text("plan_approved_by_id").references(() => users.id, { onDelete: "set null" }),
    createdById: text("created_by_id").references(() => users.id, { onDelete: "set null" }),
    publishedAt: text("published_at"),
    /** When the house closed the brief with its decisions. */
    decidedAt: text("decided_at"),
    isSeed: isSeed(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("briefs_brand_idx").on(t.brandId), index("briefs_status_idx").on(t.status)],
);

/* ------------------------------------------------------------------ */
/* Projects, members, invitations, plan                                */
/* ------------------------------------------------------------------ */

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    visibility: text("visibility").$type<ProjectVisibility>().notNull().default("private"),
    status: text("status").$type<"active" | "submitted" | "archived">().notNull().default("active"),
    briefId: text("brief_id").references(() => briefs.id, { onDelete: "set null" }),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id),
    coverUrl: text("cover_url"),
    isSeed: isSeed(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("projects_brief_idx").on(t.briefId), index("projects_owner_idx").on(t.ownerId)],
);

export const projectMembers = sqliteTable(
  "project_members",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roles: jsonArray<ProjectRole>("roles"),
    joinedAt: text("joined_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.userId] }), index("project_members_user_idx").on(t.userId)],
);

/** Invitations to join a project (team formation) or to take part in a brief (talent outreach). */
export const invitations = sqliteTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    kind: text("kind").$type<"project" | "brief">().notNull(),
    projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
    briefId: text("brief_id").references(() => briefs.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roles: jsonArray<ProjectRole>("roles"),
    message: text("message").notNull().default(""),
    invitedById: text("invited_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").$type<InvitationStatus>().notNull().default("pending"),
    isSeed: isSeed(),
    createdAt: created(),
    respondedAt: text("responded_at"),
  },
  (t) => [index("invitations_user_idx").on(t.userId, t.status), index("invitations_project_idx").on(t.projectId)],
);

export const milestones = sqliteTable(
  "milestones",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    dueAt: text("due_at"),
    order: integer("order").notNull(),
    createdAt: created(),
  },
  (t) => [index("milestones_project_idx").on(t.projectId)],
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    milestoneId: text("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    role: text("role").$type<ProjectRole>().notNull(),
    assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status").$type<TaskStatus>().notNull().default("todo"),
    dependsOn: jsonArray<string>("depends_on"),
    sourceAiRunId: text("source_ai_run_id"),
    order: integer("order").notNull().default(0),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("tasks_project_idx").on(t.projectId)],
);

/* ------------------------------------------------------------------ */
/* Blobs and assets                                                    */
/* ------------------------------------------------------------------ */

/** Metadata for content-addressed files under $ATELIER_DATA_DIR/blobs (src/server/storage/blobs.ts). */
export const blobs = sqliteTable("blobs", {
  hash: text("hash").primaryKey(),
  size: integer("size").notNull(),
  contentType: text("content_type").notNull(),
  createdAt: created(),
});

/**
 * Who may read a blob (architecture §5): a viewer may fetch /api/blobs/:hash only if one of its refs is
 * public, belongs to a project the viewer can see, or belongs to the viewer.
 */
export const blobRefs = sqliteTable(
  "blob_refs",
  {
    hash: text("hash")
      .notNull()
      .references(() => blobs.hash),
    scope: text("scope").$type<BlobRefScope>().notNull(),
    projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    /** asset | asset_original | version | preview | upload | portfolio */
    refType: text("ref_type").notNull(),
    refId: text("ref_id").notNull(),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("blob_refs_uq").on(t.hash, t.refType, t.refId),
    index("blob_refs_hash_idx").on(t.hash),
    index("blob_refs_ref_idx").on(t.refType, t.refId),
  ],
);

export const assets = sqliteTable(
  "assets",
  {
    /** Library assets use their catalog id; uploads use `ast_…`. */
    id: text("id").primaryKey(),
    /** null = library asset (public). */
    projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
    libraryId: text("library_id"),
    kind: text("kind").$type<AssetKind>().notNull(),
    name: text("name").notNull(),
    /** Localised names for library assets. */
    names: text("names", { mode: "json" }).$type<LocalizedString>(),
    category: text("category").notNull().default(""),
    blobHash: text("blob_hash")
      .notNull()
      .references(() => blobs.hash),
    originalBlobHash: text("original_blob_hash")
      .notNull()
      .references(() => blobs.hash),
    thumbnailUrl: text("thumbnail_url"),
    manifest: text("manifest", { mode: "json" }).$type<AssetManifest>().notNull(),
    license: text("license", { mode: "json" }).$type<AssetLicense>(),
    uploadedById: text("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    isSeed: isSeed(),
    createdAt: created(),
  },
  (t) => [index("assets_project_idx").on(t.projectId), index("assets_blob_idx").on(t.blobHash)],
);

/* ------------------------------------------------------------------ */
/* Designs, alternatives, versions, drafts                             */
/* ------------------------------------------------------------------ */

export const designs = sqliteTable(
  "designs",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    category: text("category").notNull(),
    baseAssetId: text("base_asset_id")
      .notNull()
      .references(() => assets.id),
    createdById: text("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("designs_project_idx").on(t.projectId)],
);

export const alternatives = sqliteTable(
  "alternatives",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").$type<AlternativeKind>().notNull(),
    status: text("status").$type<"open" | "adopted" | "archived">().notNull().default("open"),
    headVersionId: text("head_version_id").references((): AnySQLiteColumn => versions.id),
    forkedFromVersionId: text("forked_from_version_id").references((): AnySQLiteColumn => versions.id),
    createdById: text("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("alternatives_design_idx").on(t.designId)],
);

/** Immutable, hash-chained design versions (architecture §3). */
export const versions = sqliteTable(
  "versions",
  {
    id: text("id").primaryKey(),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    alternativeId: text("alternative_id")
      .notNull()
      .references((): AnySQLiteColumn => alternatives.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    parentId: text("parent_id").references((): AnySQLiteColumn => versions.id),
    parentHash: text("parent_hash"),
    /** Canonical JSON (stableStringify(canonicalizeState(state))) — exactly the bytes that were hashed. */
    state: text("state").notNull(),
    stateHash: text("state_hash").notNull(),
    hash: text("hash").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    credits: jsonArray<VersionCredit>("credits"),
    note: text("note").notNull(),
    origin: text("origin").$type<VersionOrigin>().notNull(),
    aiRunId: text("ai_run_id"),
    restoredFromVersionId: text("restored_from_version_id").references((): AnySQLiteColumn => versions.id),
    adoptedFromVersionId: text("adopted_from_version_id").references((): AnySQLiteColumn => versions.id),
    isSeed: isSeed(),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("versions_design_number_uq").on(t.designId, t.number),
    uniqueIndex("versions_hash_uq").on(t.hash),
    index("versions_alternative_idx").on(t.alternativeId),
    index("versions_parent_idx").on(t.parentId),
  ],
);

/** Rendered views of a version. Derived data (not hashed); may be attached after the version exists. */
export const versionPreviews = sqliteTable(
  "version_previews",
  {
    versionId: text("version_id")
      .notNull()
      .references(() => versions.id, { onDelete: "cascade" }),
    view: text("view").$type<StandardView>().notNull(),
    blobHash: text("blob_hash")
      .notNull()
      .references(() => blobs.hash),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.versionId, t.view] })],
);

/** Private working state per user × design × alternative (debounced autosave). */
export const designDrafts = sqliteTable(
  "design_drafts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    alternativeId: text("alternative_id")
      .notNull()
      .references(() => alternatives.id, { onDelete: "cascade" }),
    state: text("state").notNull(),
    baseVersionId: text("base_version_id").references(() => versions.id, { onDelete: "set null" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("design_drafts_uq").on(t.userId, t.designId, t.alternativeId)],
);

/* ------------------------------------------------------------------ */
/* Notes, sign-off reviews                                             */
/* ------------------------------------------------------------------ */

export const notes = sqliteTable(
  "notes",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    versionId: text("version_id").references(() => versions.id),
    reviewId: text("review_id").references((): AnySQLiteColumn => reviews.id, { onDelete: "set null" }),
    kind: text("kind").$type<NoteKind>().notNull(),
    /** null for AI notes (the human who turned the observation into a note is `requestedById`). */
    authorId: text("author_id").references(() => users.id),
    requestedById: text("requested_by_id").references(() => users.id),
    aiRunId: text("ai_run_id"),
    body: text("body").notNull(),
    anchor: text("anchor", { mode: "json" }).$type<AnnotationAnchor>(),
    /** Per-design pin number for threads; replies carry their thread's number. */
    number: integer("number").notNull(),
    parentId: text("parent_id").references((): AnySQLiteColumn => notes.id, { onDelete: "cascade" }),
    /** The anchored part no longer exists on this lane's garment (after a garment file update); cleared on re-pin. */
    needsRepin: integer("needs_repin", { mode: "boolean" }).notNull().default(false),
    resolvedAt: text("resolved_at"),
    resolvedById: text("resolved_by_id").references(() => users.id),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("notes_design_idx").on(t.designId), index("notes_parent_idx").on(t.parentId)],
);

export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    versionId: text("version_id")
      .notNull()
      .references(() => versions.id),
    baseVersionId: text("base_version_id").references(() => versions.id),
    title: text("title").notNull(),
    message: text("message").notNull().default(""),
    status: text("status").$type<ReviewStatus>().notNull().default("open"),
    requestedById: text("requested_by_id")
      .notNull()
      .references(() => users.id),
    /** Snapshot of the criteria at request time (brief criteria, or the house defaults). */
    criteria: jsonArray<Criterion>("criteria"),
    createdAt: created(),
    updatedAt: updated(),
    decidedAt: text("decided_at"),
  },
  (t) => [
    index("reviews_project_idx").on(t.projectId, t.status),
    index("reviews_design_idx").on(t.designId),
    index("reviews_version_idx").on(t.versionId),
  ],
);

export const reviewReviewers = sqliteTable(
  "review_reviewers",
  {
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.reviewId, t.userId] }), index("review_reviewers_user_idx").on(t.userId)],
);

/** Immutable sign-off decisions. */
export const reviewDecisions = sqliteTable(
  "review_decisions",
  {
    id: text("id").primaryKey(),
    reviewId: text("review_id")
      .notNull()
      .references(() => reviews.id, { onDelete: "cascade" }),
    reviewerId: text("reviewer_id")
      .notNull()
      .references(() => users.id),
    reviewerRole: text("reviewer_role").$type<ProjectRole>().notNull(),
    decision: text("decision").$type<"approve" | "request_changes" | "comment">().notNull(),
    criteriaScores: jsonArray<{ criterionId: string; score: number; note: string }>("criteria_scores"),
    summary: text("summary").notNull(),
    createdAt: created(),
  },
  (t) => [index("review_decisions_review_idx").on(t.reviewId)],
);

/* ------------------------------------------------------------------ */
/* Proof of Skill                                                      */
/* ------------------------------------------------------------------ */

/** Immutable evidence, created only by verifiable events (architecture §4). */
export const evidence = sqliteTable(
  "evidence",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    kind: text("kind").$type<EvidenceKind>().notNull(),
    role: text("role").$type<ProjectRole>().notNull(),
    skills: jsonArray<SkillId>("skills"),
    // Evidence is never silently unlinked: deleting what it points to is refused while evidence exists (QA-014).
    projectId: text("project_id").references(() => projects.id),
    briefId: text("brief_id").references(() => briefs.id),
    versionId: text("version_id").references(() => versions.id),
    reviewId: text("review_id").references(() => reviews.id),
    decisionId: text("decision_id").references(() => reviewDecisions.id),
    submissionId: text("submission_id").references((): AnySQLiteColumn => submissions.id),
    verifierId: text("verifier_id").references(() => users.id),
    verifierRole: text("verifier_role").$type<ProjectRole>(),
    statement: text("statement").notNull().default(""),
    criteriaScores: jsonArray<{ criterionId: string; name: string; score: number }>("criteria_scores"),
    /** Weight factors (D-011); recency, repeat and critique factors are applied at read time. */
    credibility: real("credibility").notNull(),
    /** Why the verifier carries this credibility (house, education_partner, mentor, team_art_director, other, unestablished, critique). */
    credibilityTier: text("credibility_tier").$type<CredibilityTier>(),
    outcome: real("outcome").notNull(),
    scope: real("scope").notNull(),
    /** The verifiable event this item comes from; scoring keeps the strongest item per source. */
    sourceKey: text("source_key").notNull(),
    isSeed: isSeed(),
    createdAt: created(),
  },
  (t) => [
    index("evidence_user_idx").on(t.userId),
    index("evidence_project_idx").on(t.projectId),
    index("evidence_version_idx").on(t.versionId),
    index("evidence_review_idx").on(t.reviewId),
  ],
);

export const portfolioItems = sqliteTable(
  "portfolio_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    versionId: text("version_id")
      .notNull()
      .references(() => versions.id),
    title: text("title").notNull(),
    statement: text("statement").notNull().default(""),
    order: integer("order").notNull().default(0),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("portfolio_items_uq").on(t.userId, t.versionId), index("portfolio_items_user_idx").on(t.userId)],
);

/* ------------------------------------------------------------------ */
/* Brief submissions and talent                                        */
/* ------------------------------------------------------------------ */

export const submissions = sqliteTable(
  "submissions",
  {
    id: text("id").primaryKey(),
    briefId: text("brief_id")
      .notNull()
      .references(() => briefs.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    statement: text("statement").notNull().default(""),
    status: text("status").$type<SubmissionStatus>().notNull().default("submitted"),
    brandFeedback: text("brand_feedback"),
    submittedById: text("submitted_by_id")
      .notNull()
      .references(() => users.id),
    decidedById: text("decided_by_id").references(() => users.id),
    decidedAt: text("decided_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("submissions_uq").on(t.briefId, t.projectId), index("submissions_brief_idx").on(t.briefId)],
);

export const submissionVersions = sqliteTable(
  "submission_versions",
  {
    submissionId: text("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    versionId: text("version_id")
      .notNull()
      .references(() => versions.id),
    order: integer("order").notNull(),
  },
  (t) => [primaryKey({ columns: [t.submissionId, t.versionId] })],
);

/** A brand's shortlist of people for a brief (human decision; may cite the AI run that suggested them). */
export const shortlistEntries = sqliteTable(
  "shortlist_entries",
  {
    id: text("id").primaryKey(),
    briefId: text("brief_id")
      .notNull()
      .references(() => briefs.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    note: text("note").notNull().default(""),
    aiRunId: text("ai_run_id"),
    addedById: text("added_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: created(),
  },
  (t) => [uniqueIndex("shortlist_entries_uq").on(t.briefId, t.userId)],
);

/* ------------------------------------------------------------------ */
/* Activity and maintenance                                            */
/* ------------------------------------------------------------------ */

export const activity = sqliteTable(
  "activity",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    verb: text("verb").$type<ActivityDTO["verb"]>().notNull(),
    objectId: text("object_id").notNull(),
    /** User content only (titles, version labels) — sentences are composed by the UI from `verb`. */
    summary: text("summary").notNull().default(""),
    data: text("data", { mode: "json" }).$type<Record<string, string | number | null>>(),
    createdAt: created(),
  },
  (t) => [index("activity_project_idx").on(t.projectId, t.createdAt)],
);

/** Single-row flag the seed raises inside its reset transaction so append-only triggers allow DELETE. */
export const maintenance = sqliteTable("maintenance", {
  id: integer("id").primaryKey(),
  enabled: integer("enabled").notNull().default(0),
});
