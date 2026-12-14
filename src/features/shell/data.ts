import "server-only";
/**
 * Integration seam between the public experiences and atelier-platform's queries (src/server/queries).
 * Every read is wrapped in a Result so one failing section shows its own error state instead of taking the page
 * down. Visibility is the platform's job: a null means "not found or not visible to this viewer".
 */
import type {
  DesignSummary,
  BrandDetailDTO,
  BriefDTO,
  BriefStatus,
  EvidenceDTO,
  FolioDTO,
  InvitationDTO,
  ProjectSummary,
  PublicPieceDTO,
  ReviewDTO,
  ShortlistEntryDTO,
  SubmissionDTO,
  TalentCardDTO,
  VersionSummary,
} from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { SkillBand, SkillId } from "@/contracts/skills";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import * as q from "@/server/queries";
import type { AttentionDTO, BrandListItem } from "@/server/queries";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function attempt<T>(label: string, run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (err) {
    // Next's control flow (dynamic-usage bailout, redirect, notFound) is not a failure: let it propagate.
    unstable_rethrow(err);
    console.error(`[uipub] ${label} failed:`, err);
    return { ok: false, error: label };
  }
}

export interface BriefFilters {
  status?: BriefStatus[];
  brandIds?: string[];
  role?: ProjectRole;
  limit?: number;
}

export async function listBriefs(filters: BriefFilters = {}): Promise<Result<BriefDTO[]>> {
  return attempt("listBriefs", () => q.listBriefs(filters));
}

/** Memoised per request: the segment layout (404 before streaming, QA-022), metadata and page share one read. */
export const getBrief = cache(async (briefId: string): Promise<Result<BriefDTO | null>> =>
  attempt("getBrief", () => q.getBrief(briefId)),
);

export interface PieceFilters {
  category?: string;
  brandId?: string;
  userId?: string;
  limit?: number;
}

export async function listPublicPieces(filters: PieceFilters = {}): Promise<Result<PublicPieceDTO[]>> {
  return attempt("listPublicPieces", () => q.listPublicPieces(filters));
}

export async function listDesignVersions(designId: string): Promise<Result<VersionSummary[]>> {
  return attempt("listDesignVersions", async () => (await q.listDesignVersions(designId)) ?? []);
}

/**
 * One real, visible evidence item for the landing's "Prove" chapter: the approval behind the most recent public
 * piece, as it appears on its first credited contributor's record. Null when nothing public has been approved yet.
 */
export async function getFeaturedEvidence(piece: PublicPieceDTO | null): Promise<Result<EvidenceDTO | null>> {
  return attempt("getFeaturedEvidence", async () => {
    const person = piece?.credits[0]?.user;
    if (!piece || !person) return null;
    const list = (await q.listEvidenceForUsers([person.id])).get(person.id) ?? [];
    return list.find((e) => e.version?.id === piece.version.id) ?? null;
  });
}

export interface TalentFilters {
  role?: ProjectRole;
  skill?: SkillId;
  minBand?: SkillBand;
  q?: string;
  limit?: number;
}

export async function listTalent(filters: TalentFilters = {}): Promise<Result<TalentCardDTO[]>> {
  return attempt("listTalent", () => q.listTalent(filters));
}

/** Houses only (education providers are brands of kind "education" and are listed with mentors, not here). */
export async function listBrands(): Promise<Result<BrandListItem[]>> {
  return attempt("listBrands", async () => (await q.listBrands()).filter((b) => b.kind === "house"));
}

export const getBrandBySlug = cache(
  async (slug: string): Promise<Result<(BrandDetailDTO & { kind: "house" | "education" }) | null>> =>
    attempt("getBrandBySlug", () => q.getBrandBySlug(slug)),
);

export const getFolio = cache(async (handle: string): Promise<Result<FolioDTO | null>> =>
  attempt("getFolio", () => q.getFolio(handle)),
);

export async function listBriefTeams(briefId: string): Promise<Result<{ teams: ProjectSummary[]; hiddenCount: number }>> {
  return attempt("listBriefTeams", async () => {
    const r = await q.listBriefTeams(briefId);
    return { teams: r?.projects ?? [], hiddenCount: r?.hiddenCount ?? 0 };
  });
}

export async function listSubmissions(briefId: string): Promise<Result<SubmissionDTO[]>> {
  return attempt("listSubmissions", async () => (await q.listSubmissions(briefId)) ?? []);
}

export async function listMyProjects(): Promise<Result<ProjectSummary[]>> {
  return attempt("listMyProjects", () => q.listMyProjects());
}

export async function listMyReviews(as: "reviewer" | "requester"): Promise<Result<ReviewDTO[]>> {
  return attempt("listMyReviews", () => q.listMyReviews({ as, status: ["open"] }));
}

export async function listMyInvitations(): Promise<Result<InvitationDTO[]>> {
  return attempt("listMyInvitations", () => q.listMyInvitations("pending"));
}

export async function listShortlist(briefId: string): Promise<Result<ShortlistEntryDTO[]>> {
  return attempt("listShortlist", () => q.listShortlist(briefId));
}

export async function listMyHouseBriefs(): Promise<Result<BriefDTO[]>> {
  return attempt("listMyHouseBriefs", () => q.listMyHouseBriefs());
}

/** Everything waiting for the viewer: sign-offs to decide, changes asked of them, open notes, fit notes, invitations. */
export async function getAttention(limit = 20): Promise<Result<AttentionDTO>> {
  return attempt("getAttention", () => q.getAttention(limit));
}

/** A project's pieces with their Line heads (what a team can submit to a brief). */
export async function listProjectDesigns(projectId: string): Promise<Result<DesignSummary[]>> {
  return attempt("listProjectDesigns", async () => (await q.listProjectDesigns(projectId)) ?? []);
}

/** One version with its design state (memoised per request): public pieces' colour strips read their parts here. */
export const getVersionDetail = cache(async (versionId: string) => attempt("getVersionDetail", () => q.getVersionDetail(versionId)));
/** A piece's title, when the viewer may see it (null otherwise): evidence rows name what was judged (QA, UX v3). */
export const getDesignTitle = cache(async (designId: string) =>
  attempt("getDesign", async () => (await q.getDesign(designId))?.title ?? null),
);
/** The library garment ("shirt-classic") an asset is, so a styled preview can hand over to the builder (/create). */
export const libraryGarmentId = cache(async (assetId: string) =>
  attempt("listLibraryAssets", async () => (await q.listLibraryAssets("garment")).find((a) => a.id === assetId)?.libraryId ?? null),
);
