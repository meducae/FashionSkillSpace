import "server-only";
/**
 * Integration seam between the public experiences and atelier-platform's queries (src/server/queries/*).
 * Every read is wrapped in a Result so one failing section shows its own error state instead of taking the page
 * down. While a platform query does not exist yet, the seam returns an honest empty result (never invented data).
 */
import type {
  BrandDetailDTO,
  BrandSummary,
  BriefDTO,
  BriefStatus,
  EvidenceDTO,
  FolioDTO,
  PublicPieceDTO,
  TalentCardDTO,
  VersionSummary,
} from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { SkillBand, SkillId } from "@/contracts/skills";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function attempt<T>(label: string, run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (err) {
    // Rethrow Next control-flow errors (notFound/redirect) — they are not failures.
    if (err && typeof err === "object" && "digest" in err && typeof err.digest === "string") {
      if (err.digest.startsWith("NEXT_")) throw err;
    }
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
  return attempt("listBriefs", async () => {
    void filters;
    return [] as BriefDTO[];
  });
}

export async function getBrief(briefId: string): Promise<Result<BriefDTO | null>> {
  return attempt("getBrief", async () => {
    void briefId;
    return null;
  });
}

export interface PieceFilters {
  category?: string;
  brandId?: string;
  userId?: string;
  limit?: number;
}

export async function listPublicPieces(filters: PieceFilters = {}): Promise<Result<PublicPieceDTO[]>> {
  return attempt("listPublicPieces", async () => {
    void filters;
    return [] as PublicPieceDTO[];
  });
}

export async function listDesignVersions(designId: string): Promise<Result<VersionSummary[]>> {
  return attempt("listDesignVersions", async () => {
    void designId;
    return [] as VersionSummary[];
  });
}

export async function getFeaturedEvidence(): Promise<Result<EvidenceDTO | null>> {
  return attempt("getFeaturedEvidence", async () => null);
}

export interface TalentFilters {
  role?: ProjectRole;
  skill?: SkillId;
  minBand?: SkillBand;
  q?: string;
  limit?: number;
}

export async function listTalent(filters: TalentFilters = {}): Promise<Result<TalentCardDTO[]>> {
  return attempt("listTalent", async () => {
    void filters;
    return [] as TalentCardDTO[];
  });
}

export async function listBrands(): Promise<Result<(BrandSummary & { openBriefs: number })[]>> {
  return attempt("listBrands", async () => [] as (BrandSummary & { openBriefs: number })[]);
}

export async function getBrandBySlug(slug: string): Promise<Result<BrandDetailDTO | null>> {
  return attempt("getBrandBySlug", async () => {
    void slug;
    return null;
  });
}

export async function getFolio(handle: string): Promise<Result<FolioDTO | null>> {
  return attempt("getFolio", async () => {
    void handle;
    return null;
  });
}
