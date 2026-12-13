/**
 * Domain DTOs returned by server queries / API routes and consumed by UI sessions.
 * The DB schema (src/server/db/schema.ts) is internal to the platform session; these shapes are the contract.
 * All timestamps are ISO strings. Ids are opaque strings. `isSeed` marks demo data (label it in the UI).
 * OWNER: lead.
 */
import type { AssetLicense, AssetManifest, AssetKind, LocalizedText } from "./asset";
import type { AiRunKind, AiRunStatus, AiRunStep, ProjectPlan } from "./ai";
import type { AnnotationAnchor } from "./viewport";
import type { DesignState, StandardView, StateChange } from "./design-state";
import type { Capability, ProjectRole } from "./roles";
import type { SkillBand, SkillId } from "./skills";

export type Locale = "uz" | "ru" | "en";

export interface UserSummary {
  id: string;
  handle: string;
  name: string;
  avatarUrl: string | null;
  primaryRole: ProjectRole;
  headline: string | null; // "Womenswear designer, Tashkent"
  location: string | null;
  isSeed: boolean;
}

export interface Viewer extends UserSummary {
  email: string;
  locale: Locale;
  brandIds: string[]; // houses the viewer can act for
}

export interface BrandSummary {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  city: string | null;
  isSeed: boolean;
}

export interface BrandIdentity {
  palette: string[]; // hex
  /** Optional colour names parallel to `palette` ("brick terracotta"), as fashion teams speak (CR-7). */
  paletteNames?: string[];
  values: string[];
  voice: string;
  references: string[]; // free text (eras, artists, materials)
}

export interface Criterion {
  id: string;
  name: string;
  description: string;
  weight: number; // 0..100, sums to 100 per brief
}

export type BriefStatus = "draft" | "open" | "reviewing" | "closed";

export interface BriefDTO {
  id: string;
  brand: BrandSummary;
  title: string;
  summary: string;
  creativeDirection: string;
  targetAudience: string;
  identity: BrandIdentity;
  requirements: string[];
  deliverables: string[];
  timeline: { opensAt: string; submissionDeadline: string; reviewDate: string | null };
  requiredRoles: { role: ProjectRole; count: number }[];
  evaluationCriteria: Criterion[];
  compensation: { kind: "paid" | "internship" | "production" | "recognition"; detail: string };
  ipTerms: string;
  /** Whether participants may publish brief work to their Folio, and when (drives the Publish control). */
  portfolioPolicy: "allowed" | "after_decision" | "not_allowed";
  /** The house's decision date for "after_decision" (ISO), null otherwise. */
  decisionAt: string | null;
  status: BriefStatus;
  coverUrl: string | null;
  teamsCount: number;
  aiPlanRunId: string | null;
  /** The human-edited plan approved at publish time (the AI draft lives in the AI run). */
  plan: ProjectPlan | null;
  planApprovedBy: UserSummary | null;
  createdAt: string;
  isSeed: boolean;
}

export interface BrandDetailDTO extends BrandSummary {
  /** House or education partner (always filled by the platform; optional for older fixtures). */
  kind?: "house" | "education";
  /** The house's campaign image (local /images/… path), null when none (optional for older fixtures). */
  coverUrl?: string | null;
  about: string;
  identity: BrandIdentity;
  website: string | null;
  members: { user: UserSummary; title: string }[];
}

/** Publicly visible approved work (Discover, landing live content, House "selected work"). */
export interface PublicPieceDTO {
  design: { id: string; title: string; category: string };
  project: { id: string; title: string };
  brief: { id: string; title: string; brand: BrandSummary } | null;
  version: VersionSummary;
  credits: { user: UserSummary; role: ProjectRole; contribution: string }[];
  approval: { reviewer: UserSummary; reviewerRole: ProjectRole; decidedAt: string } | null;
  isSeed: boolean;
}

export interface TalentCardDTO {
  user: UserSummary;
  skills: SkillScore[];
  verifiedItems: number;
  verifiedProjects: number;
  latestEvidenceAt: string | null;
}

export interface InvitationDTO {
  id: string;
  kind: "project" | "brief";
  project: { id: string; title: string } | null;
  brief: { id: string; title: string; brand: BrandSummary } | null;
  roles: ProjectRole[];
  message: string;
  invitedBy: UserSummary;
  invitee: UserSummary;
  status: "pending" | "accepted" | "declined" | "withdrawn";
  createdAt: string;
  respondedAt: string | null;
  isSeed: boolean;
}

/** A brand's shortlist entry — the human decision taken after (optional) AI recommendations. */
export interface ShortlistEntryDTO {
  id: string;
  brief: { id: string; title: string };
  user: UserSummary;
  addedBy: UserSummary;
  note: string;
  aiRunId: string | null;
  createdAt: string;
}

/** Demo access cards on the sign-in page (clearly labelled as demo). */
export interface DemoPersonaDTO {
  user: UserSummary;
  brand: BrandSummary | null;
  story: string;
  /** Position in the numbered demo path on /signin (1 designer → 2 art director → 3 talent lead), null if not on it. */
  demoStep: number | null;
}

export type ProjectVisibility = "private" | "brief" | "public";

export interface ProjectMemberDTO {
  user: UserSummary;
  roles: ProjectRole[];
  isOwner: boolean;
  joinedAt: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  description: string;
  visibility: ProjectVisibility;
  status: "active" | "submitted" | "archived";
  brief: { id: string; title: string; brand: BrandSummary } | null;
  coverUrl: string | null;
  members: ProjectMemberDTO[];
  designsCount: number;
  updatedAt: string;
  isSeed: boolean;
}

export interface ProjectDetail extends ProjectSummary {
  /** Capabilities of the current viewer in this project (empty for anonymous viewers). */
  viewerCapabilities: Capability[];
  plan: { milestones: MilestoneDTO[]; tasks: TaskDTO[] } | null;
}

export interface MilestoneDTO {
  id: string;
  title: string;
  dueAt: string | null;
  order: number;
}

export interface TaskDTO {
  id: string;
  milestoneId: string | null;
  title: string;
  description: string;
  role: ProjectRole;
  assignee: UserSummary | null;
  status: "todo" | "doing" | "review" | "done";
  dependsOn: string[];
  sourceAiRunId: string | null;
}

export interface AssetDTO {
  id: string;
  kind: AssetKind;
  name: string;
  blobHash: string;
  originalBlobHash: string;
  manifest: AssetManifest;
  license: AssetLicense | null; // null = uploaded by a user (their own work)
  uploadedBy: UserSummary | null;
  createdAt: string;
}

export type AlternativeKind = "main" | "colourway" | "fabrication" | "silhouette" | "styling";

export interface AlternativeSummary {
  id: string;
  name: string;
  kind: AlternativeKind;
  status: "open" | "adopted" | "archived";
  headVersionId: string | null;
  forkedFromVersionId: string | null;
  createdBy: UserSummary;
  createdAt: string;
}

export interface VersionCredit {
  userId: string;
  role: ProjectRole;
  contribution: string; // short human text, e.g. "Changed shell fabric to silk satin"
}

export type VersionOrigin = "manual" | "ai_proposal" | "restore" | "adopt" | "import";

export interface VersionPreview {
  view: StandardView;
  url: string; // /api/blobs/<hash>
  width: number;
  height: number;
}

export interface VersionSummary {
  id: string;
  designId: string;
  alternativeId: string;
  number: number; // sequential per design: V1, V2…
  hash: string; // chained commit hash
  stateHash: string;
  note: string; // the design note (why)
  author: UserSummary;
  credits: VersionCredit[];
  origin: VersionOrigin;
  aiRunId: string | null;
  restoredFromVersionId: string | null;
  adoptedFromVersionId: string | null;
  parentId: string | null;
  previews: VersionPreview[];
  /** Approved by at least one sign-off. */
  approved: boolean;
  createdAt: string;
}

export interface VersionDetail extends VersionSummary {
  state: DesignState;
  /** Deterministic changes vs parent (empty for V1). */
  changes: StateChange[];
  /** Result of re-hashing state + chain on read. */
  integrity: "verified" | "broken";
}

export interface DesignSummary {
  id: string;
  projectId: string;
  title: string;
  category: string; // dress, jacket…
  baseAsset: { id: string; name: string; kind: AssetKind };
  line: VersionSummary | null; // head of main
  alternatives: AlternativeSummary[];
  versionsCount: number;
  openNotesCount: number;
  updatedAt: string;
}

/** GET /api/designs/:id — a piece with its base asset (incl. manifest), every referenced asset and the viewer's capabilities. */
export interface DesignDetail extends Omit<DesignSummary, "baseAsset"> {
  baseAsset: AssetDTO;
  /** Every asset referenced by any version of this design (garments + accessories). */
  assets: AssetDTO[];
  viewerCapabilities: Capability[];
}

export type NoteKind = "note" | "fit" | "ai";

export interface NoteDTO {
  id: string;
  projectId: string;
  designId: string;
  versionId: string | null;
  reviewId: string | null;
  kind: NoteKind;
  author: UserSummary | null; // null for AI notes
  aiRunId: string | null;
  body: string;
  anchor: AnnotationAnchor | null;
  number: number; // per-design sequential number shown on the pin
  parentId: string | null;
  resolvedAt: string | null;
  resolvedBy: UserSummary | null;
  createdAt: string;
  replies: NoteDTO[];
  /** The anchored part no longer exists on this lane's garment (after a garment-file update); re-place the pin. */
  needsRepin?: boolean;
}

export type ReviewStatus = "open" | "approved" | "changes_requested" | "withdrawn" | "superseded";

export interface ReviewDecisionDTO {
  id: string;
  reviewer: UserSummary;
  reviewerRole: ProjectRole;
  decision: "approve" | "request_changes" | "comment";
  criteriaScores: { criterionId: string; score: number; note: string }[];
  summary: string;
  createdAt: string;
}

export interface ReviewDTO {
  id: string;
  projectId: string;
  designId: string;
  version: VersionSummary;
  baseVersion: VersionSummary | null; // compared against (usually previous approved/parent)
  title: string;
  message: string;
  status: ReviewStatus;
  requestedBy: UserSummary;
  reviewers: UserSummary[];
  criteria: Criterion[];
  decisions: ReviewDecisionDTO[];
  createdAt: string;
  decidedAt: string | null;
}

export type EvidenceKind = "approved_version" | "brief_selection" | "mentor_verification" | "review_given";

export interface EvidenceDTO {
  id: string;
  user: UserSummary;
  kind: EvidenceKind;
  role: ProjectRole;
  skills: SkillId[];
  project: { id: string; title: string; visibility: ProjectVisibility } | null;
  brief: { id: string; title: string; brand: BrandSummary } | null;
  version: VersionSummary | null;
  verifier: UserSummary | null;
  verifierRole: ProjectRole | null;
  /** The institution the verifier acted for — the credibility tier ("Mentor · Ustaxona School…"). */
  verifierOrg: (BrandSummary & { kind: "house" | "education" }) | null;
  statement: string;
  criteriaScores: { criterionId: string; name: string; score: number }[];
  weight: number;
  /**
   * Why this item weighs what it does — the factors multiply into `weight` (D-011/D-012/D-016). Always filled by the
   * platform from the same computation as the scores; optional only so fixtures written earlier keep compiling.
   * UI copy examples: "Verifier without verified standing ×0.15", "Repeated verifier ×0.6",
   * "Critique not yet confirmed by an outcome ×0.1".
   */
  weightFactors?: {
    /** house/education partner 1.0 · mentor 0.7 · team art director 0.6 · other 0.4 · unestablished 0.15 · critique (see `critique`). */
    tier: "house" | "education_partner" | "mentor" | "team_art_director" | "other" | "unestablished" | "critique";
    credibility: number;
    /** Sign-off scores / selection / shortlist / mentor verification. */
    outcome: number;
    /** House brief 1 · team project 0.7 · mentored practice 0.6. */
    scope: number;
    /** Two-year half-life, floor 0.35. */
    recency: number;
    /** 0.6^k when the same verifier already verified this person k times. */
    repeat: number;
    /** 0.1 for a critique no independent outcome has confirmed yet, else 1. */
    critique: number;
  };
  /**
   * True when the evidence comes from a project the viewer cannot see: project, brief, version, statement and
   * verifier are nulled, but the item still counts in skill scores. UI shows "Private project" (not "no project").
   */
  redacted: boolean;
  createdAt: string;
  isSeed: boolean;
}

export interface SkillScore {
  skillId: SkillId;
  band: SkillBand;
  score: number; // 0..100 (relative scale, explained in UI)
  evidenceCount: number;
  projectCount: number;
  topEvidenceIds: string[];
}

export interface FolioDTO {
  user: UserSummary;
  bio: string | null;
  disciplines: string[];
  links: { label: string; url: string }[];
  skills: SkillScore[];
  evidence: EvidenceDTO[]; // visible to the viewer
  portfolio: PortfolioItemDTO[];
  credits: { project: ProjectSummary; roles: ProjectRole[]; versions: number }[];
  briefs: { brief: BriefDTO; outcome: "submitted" | "shortlisted" | "selected" }[];
  /** Recorded activity — shown explicitly as "saved, not counted toward skills" (anti-volume principle). */
  activity: { versionsSaved: number; notesWritten: number };
}

export interface PortfolioItemDTO {
  id: string;
  title: string;
  statement: string;
  project: { id: string; title: string };
  design: { id: string; title: string };
  version: VersionDetail; // includes state for the interactive 3D viewer
  evidenceIds: string[];
  order: number;
}

export interface SubmissionDTO {
  id: string;
  brief: { id: string; title: string };
  project: ProjectSummary;
  versions: VersionSummary[];
  statement: string;
  status: "submitted" | "shortlisted" | "selected" | "declined";
  brandFeedback: string | null;
  submittedBy: UserSummary;
  createdAt: string;
}

export interface AiRunDTO {
  id: string;
  kind: AiRunKind;
  status: AiRunStatus;
  provider: "codex-cli";
  model: string;
  steps: AiRunStep[];
  /** Validated output (CreativeReview | ProjectPlan | TalentMatch | ChangeNote), null until succeeded. */
  output: unknown | null;
  /** Items removed by reference validation, shown to the user for transparency. */
  dropped: { path: string; reason: string }[];
  error: { code: string; message: string } | null;
  requestedBy: UserSummary;
  projectId: string | null;
  designId: string | null;
  versionId: string | null;
  briefId: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface AiProposalDTO {
  id: string;
  runId: string;
  designId: string;
  baseVersionId: string;
  title: string;
  rationale: string;
  expectedEffect: string;
  status: "pending" | "accepted" | "rejected";
  decidedBy: UserSummary | null;
  decidedAt: string | null;
  resultingVersionId: string | null;
}

export interface ActivityDTO {
  id: string;
  projectId: string;
  actor: UserSummary | null;
  verb:
    | "project.created"
    | "member.joined"
    | "design.created"
    | "version.created"
    | "alternative.created"
    | "alternative.adopted"
    | "review.requested"
    | "review.decided"
    | "note.created"
    | "ai.run.completed"
    | "submission.created";
  objectId: string;
  summary: string;
  createdAt: string;
}

/** Standard API error body for every non-2xx JSON response. */
export interface ApiError {
  error: { code: string; message: string; details?: unknown };
}

/* ------------------------------------------------------------------ */
/* Shapes used by UI through src/client (moved from server modules)    */
/* ------------------------------------------------------------------ */

/** GET /api/library — a curated (public) library asset; id = catalog id, blobHash is in the store. */
export interface LibraryAssetDTO extends AssetDTO {
  libraryId: string;
  category: string; // "dress", "bag", …
  names: LocalizedText | null;
  thumbnailUrl: string | null;
}

/** GET /api/brands — houses and education partners. */
export interface BrandListItem extends BrandSummary {
  kind: "house" | "education";
  openBriefs: number;
}

/** The viewer's private working state for one lane (debounced autosave). */
export interface DraftDTO {
  designId: string;
  alternativeId: string;
  state: DesignState;
  baseVersionId: string | null;
  updatedAt: string;
}

/** Studio "Needs your attention" (GET /api/me/attention). */
export interface AttentionDTO {
  changesRequested: ReviewDTO[];
  signOffQueue: ReviewDTO[];
  openNotes: NoteDTO[];
  openFitNotes: NoteDTO[];
  invitations: InvitationDTO[];
}

/** Project credits masthead (who did what, from version credits — never from activity counts). */
export interface ProjectCreditDTO {
  user: UserSummary;
  role: ProjectRole;
  contributions: { versionId: string; designId: string; number: number; contribution: string; approved: boolean }[];
}

/** POST /api/designs/:designId/garment — the result of updating a piece's garment file as its next version (D-020). */
export interface GarmentUpdateDTO {
  /** The new version, with its state and change list (the studio opens it directly). */
  version: VersionDetail;
  asset: AssetDTO;
  /** Part ids: overrides carried over / overrides dropped / new in the file / gone from the file. */
  parts: { carried: string[]; dropped: string[]; added: string[]; removed: string[] };
  notesNeedingRepin: string[];
}
