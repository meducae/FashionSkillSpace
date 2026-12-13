/**
 * Seed content contract — between atelier-product (writes the content) and atelier-platform (imports it).
 * OWNER: atelier-product. Importer: atelier-platform (`npm run db:seed`).
 *
 * Principles (agreed with platform; see docs/decisions.md D-product-3):
 * 1. EVENTS, not derived rows. Content says what people did — versions, notes, sign-off requests and decisions,
 *    submissions and brand decisions, mentor verifications — with timestamps. The importer replays them through the
 *    real services with an injected clock, so hashes, evidence (D-012 scope-aware skills) and skill scores come from
 *    the same code paths as live use. Content never contains evidence rows, scores, hashes or blob hashes.
 * 2. NO AI OUTPUT. No version with origin "ai_proposal", no note of kind "ai", no AI runs. Brief plans in seed are
 *    human-written and human-approved (`aiPlanRunId` stays null).
 * 3. Everything imported from here gets `isSeed = true` and is labelled "Demo data" in the UI.
 * 4. Cross-references use stable keys ("u-…", "h-…", "b-…", "p-…", "d-…", "v-…", "r-…", "n-…"), never DB ids.
 *    The importer may use them as DB ids (they are unique across the whole content).
 * 5. Library references are catalog ids from public/library/catalog.json, written through
 *    src/seed/content/library-ids.ts (the only file to change when the catalog ids change).
 * 6. Times are ISO-8601 with the Tashkent offset (+05:00). Content is chronological per design.
 */
import type { LocalizedText } from "@/contracts/asset";
import type { ProjectPlan } from "@/contracts/ai";
import type { AccessoryPlacement, PartOverride, Presentation, StandardView } from "@/contracts/design-state";
import type {
  AlternativeKind,
  BrandIdentity,
  BriefStatus,
  Criterion,
  Locale,
  ProjectVisibility,
} from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { SkillId } from "@/contracts/skills";

export const SEED_CONTENT_SCHEMA = "atelier/seed-content@1" as const;

/** ISO-8601 timestamp, e.g. "2026-11-24T10:30:00+05:00". */
export type Iso = string;

/* ------------------------------------------------------------------ */
/* People and houses                                                   */
/* ------------------------------------------------------------------ */

export interface SeedPerson {
  key: string; // "u-nilufar"
  handle: string; // unique, url-safe: "nilufar"
  name: string;
  /** Reserved, non-routable domain (RFC 2606): <handle>@demo.atelier3d.test */
  email: string;
  primaryRole: ProjectRole;
  headline: string;
  location: string;
  /** Written by the person, in the language they would use. */
  bio: string;
  disciplines: string[];
  /** No links to real people or real sites. */
  links: { label: string; url: string }[];
  locale: Locale;
  /** One-click demo access on /signin (users.demoStory / demoOrder → DemoPersonaDTO). Omit to hide. */
  demo?: { order: number; story: LocalizedText; /** Position on the numbered demo path (1 → 3), omit otherwise. */ step?: number };
  createdAt: Iso;
}

export type HouseKind = "house" | "school";

export interface SeedHouse {
  key: string; // "h-tola"
  slug: string;
  name: string;
  /** "school" = an education partner whose mentors verify learners' evidence (credibility tier, D-012). */
  kind: HouseKind;
  city: string;
  about: string;
  website: null; // fictional houses have no website
  identity: BrandIdentity;
  members: { personKey: string; title: string }[];
  /** Optional local imagery ("/images/…"), added once licensed assets exist. */
  logoUrl?: string;
  coverUrl?: string;
  createdAt: Iso;
}

/* ------------------------------------------------------------------ */
/* Briefs                                                              */
/* ------------------------------------------------------------------ */

/** Machine-checkable part of the IP terms (= briefs.portfolioPolicy in the platform schema). */
export type PortfolioPolicy = "allowed" | "after_decision" | "not_allowed";

export interface SeedBrief {
  key: string; // "b-tashkent-modernism"
  houseKey: string;
  createdByKey: string;
  /** Language the brief is written in (content stays in the author's language; AI answers in the viewer's). */
  language: Locale;
  title: string;
  summary: string;
  creativeDirection: string;
  targetAudience: string;
  identity: BrandIdentity;
  requirements: string[];
  deliverables: string[];
  timeline: { opensAt: Iso; submissionDeadline: Iso; reviewDate: Iso | null };
  requiredRoles: { role: ProjectRole; count: number }[];
  /** Weights sum to 100 (tested). Criterion ids are stable: "c-…". */
  evaluationCriteria: Criterion[];
  compensation: { kind: "paid" | "internship" | "production" | "recognition"; detail: string };
  ipTerms: string;
  portfolioPolicy: PortfolioPolicy;
  status: BriefStatus;
  /** Human-written, human-approved plan (never AI output in seed). Its criteria mirror evaluationCriteria. */
  plan: ProjectPlan | null;
  planApprovedByKey: string | null;
  publishedAt: Iso | null; // null for drafts
  /** Optional local cover image ("/images/…"). */
  coverUrl?: string;
  createdAt: Iso;
}

/* ------------------------------------------------------------------ */
/* Design states                                                       */
/* ------------------------------------------------------------------ */

/**
 * A DesignState without blob hashes: the importer fills `base.blobHash` and each accessory's `blobHash` from the
 * imported library assets (catalog id → asset row), then validates with designStateSchema.
 * `base.assetId` and accessory `assetId` are LIBRARY CATALOG ids; part ids are manifest part ids.
 */
export interface SeedDesignState {
  base: { assetId: string };
  parts: Record<string, PartOverride>;
  accessories: Array<Omit<AccessoryPlacement, "blobHash">>;
  presentation: Presentation;
}

/**
 * Where a pinned note sits, expressed relative to a part's bounding box in the asset manifest
 * (the exact surface point is unknown until the GLB exists). Convert with `anchorFromHint` (./anchors.ts).
 */
export interface SeedAnchorHint {
  partId: string;
  face: "front" | "back" | "left" | "right";
  /** 0..1 across the face (left→right as seen from that face) and 0..1 up the face (bottom→top). */
  u: number;
  v: number;
  /** 0..1 into the bounding box from that face, so the pin sits on the cloth (fitted by tools/fit-anchors.ts). Default 0. */
  inset?: number;
  view: StandardView;
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export type SeedVersionOrigin = "manual" | "restore" | "adopt" | "import";

export interface SeedVersion {
  key: string; // "v-…"; numbers (V1, V2…) are assigned per design in array order
  alternativeKey: string;
  authorKey: string;
  credits: { personKey: string; role: ProjectRole; contribution: string }[];
  /** The design note: why, not what (the diff says what). */
  note: string;
  origin: SeedVersionOrigin;
  restoredFromKey?: string;
  adoptedFromKey?: string;
  state: SeedDesignState;
  at: Iso;
}

export interface SeedAlternative {
  key: string; // the first alternative of a design is its Line (kind "main")
  name: string;
  kind: AlternativeKind;
  forkedFromVersionKey: string | null;
  createdByKey: string;
  createdAt: Iso;
  archivedAt?: Iso;
}

export interface SeedDesign {
  key: string;
  title: string;
  category: string;
  /** Library garment catalog id. */
  garmentId: string;
  createdByKey: string;
  createdAt: Iso;
  alternatives: SeedAlternative[];
  /** Chronological across alternatives. Parent = previous version on the same alternative, or its fork point. */
  versions: SeedVersion[];
}

export interface SeedNote {
  key: string;
  designKey: string;
  /** The version the note was written on. */
  versionKey: string | null;
  reviewKey?: string;
  kind: "note" | "fit"; // never "ai"
  authorKey: string;
  body: string;
  anchor: SeedAnchorHint | null;
  at: Iso;
  replies?: { key: string; authorKey: string; body: string; at: Iso }[];
  resolved?: { byKey: string; at: Iso };
}

export interface SeedDecision {
  key: string;
  reviewerKey: string;
  reviewerRole: ProjectRole;
  decision: "approve" | "request_changes" | "comment";
  /** criterionId refers to the review's criteria (the brief's, or HOUSE_DEFAULT_CRITERIA for non-brief projects). */
  scores: { criterionId: string; score: 1 | 2 | 3 | 4 | 5; note: string }[];
  summary: string;
  at: Iso;
}

export interface SeedReview {
  key: string;
  designKey: string;
  versionKey: string;
  baseVersionKey: string | null;
  title: string;
  message: string;
  requestedByKey: string;
  reviewerKeys: string[];
  /** Omit → the project's brief criteria; for projects without a brief, give criteria explicitly. */
  criteria?: Criterion[];
  at: Iso;
  decisions: SeedDecision[];
}

export interface SeedTaskProgress {
  /** Task key from the plan (the brief's plan, or the project's own plan). */
  taskKey: string;
  status: "todo" | "doing" | "review" | "done";
  assigneeKey: string | null;
}

export interface SeedSubmission {
  key: string;
  submittedByKey: string;
  statement: string;
  versionKeys: string[];
  at: Iso;
  decision?: { status: "shortlisted" | "selected" | "declined"; byKey: string; feedback: string; at: Iso };
}

export interface SeedPortfolioItem {
  personKey: string;
  designKey: string;
  versionKey: string;
  title: string;
  statement: string;
  order: number;
}

export interface SeedProject {
  key: string;
  title: string;
  description: string;
  visibility: ProjectVisibility;
  status: "active" | "submitted" | "archived";
  briefKey: string | null;
  ownerKey: string;
  createdAt: Iso;
  members: { personKey: string; roles: ProjectRole[]; joinedAt: Iso }[];
  /** For projects without a brief (school, self-initiated). Brief projects instantiate the brief's plan. */
  plan?: { plan: ProjectPlan; approvedByKey: string };
  /** Milestone due dates = planStartsAt + dueInDays. */
  planStartsAt?: Iso;
  taskProgress?: SeedTaskProgress[];
  designs: SeedDesign[];
  notes: SeedNote[];
  reviews: SeedReview[];
  submission?: SeedSubmission;
  portfolio?: SeedPortfolioItem[];
  /** Optional local cover; without it the project falls back to its best approved garment preview. */
  coverUrl?: string;
}

/* ------------------------------------------------------------------ */
/* Events outside projects                                             */
/* ------------------------------------------------------------------ */

/** A mentor verifies a learner's evidence (evidence kind "mentor_verification"). */
export interface SeedMentorVerification {
  key: string;
  learnerKey: string;
  mentorKey: string;
  /** The work verified; null when it is verified practice outside ATELIER projects (rare; still needs a statement). */
  projectKey: string | null;
  versionKey: string | null;
  role: ProjectRole;
  skills: SkillId[];
  statement: string;
  at: Iso;
}

export interface SeedShortlistEntry {
  key: string;
  briefKey: string;
  personKey: string;
  addedByKey: string;
  note: string;
  at: Iso;
}

export interface SeedInvitation {
  key: string;
  kind: "project" | "brief";
  projectKey: string | null;
  briefKey: string | null;
  inviteeKey: string;
  invitedByKey: string;
  roles: ProjectRole[];
  message: string;
  status: "pending" | "accepted" | "declined" | "withdrawn";
  at: Iso;
  respondedAt: Iso | null;
}

export interface SeedContent {
  schema: typeof SEED_CONTENT_SCHEMA;
  people: SeedPerson[];
  houses: SeedHouse[];
  briefs: SeedBrief[];
  projects: SeedProject[];
  mentorVerifications: SeedMentorVerification[];
  shortlists: SeedShortlistEntry[];
  invitations: SeedInvitation[];
}
