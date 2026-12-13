/**
 * Typed fetch wrappers for the ATELIER 3D API (client components). OWNER: atelier-platform.
 * Inputs: src/contracts/api.ts · outputs: src/contracts/domain.ts · reference: docs/api.md.
 * Every failure throws ApiRequestError { status, code, message, details } — show t(`errors.${code}`).
 */
import type { AssetKind } from "@/contracts/asset";
import type {
  AdoptAlternativeInput,
  AttachPreviewsInput,
  BriefDraftInput,
  BriefInvitationInput,
  BriefStatusInput,
  CreateAlternativeInput,
  CreateDesignInput,
  CreateNoteInput,
  CreateProjectInput,
  CreateVersionInput,
  DecideReviewInput,
  DecideSubmissionInput,
  InviteMemberInput,
  MentorVerificationInput,
  PresenceInput,
  PublishBriefInput,
  PublishPortfolioInput,
  RepinNoteInput,
  RequestReviewInput,
  RestoreVersionInput,
  ReviewerOptionDTO,
  SaveDraftInput,
  ShortlistAddInput,
  SignInInput,
  SignUpInput,
  SubmitToBriefInput,
  TalentQuery,
  UpdateBriefInput,
  UpdateMemberInput,
  UpdatePortfolioInput,
  UpdateProfileInput,
  UpdateProjectInput,
  UpdateTaskInput,
} from "@/contracts/api";
import type { StateChange } from "@/contracts/design-state";
import type { BuildGarmentAssetInput, CreateGarmentDesignInput, CreatedGarmentDesign, GarmentAssetDTO } from "@/contracts/garment-api";
import type {
  ActivityDTO,
  AlternativeSummary,
  AssetDTO,
  BriefDTO,
  DemoPersonaDTO,
  DesignSummary,
  EvidenceDTO,
  FolioDTO,
  InvitationDTO,
  NoteDTO,
  PortfolioItemDTO,
  ProjectDetail,
  ProjectSummary,
  PublicPieceDTO,
  ReviewDTO,
  ShortlistEntryDTO,
  SubmissionDTO,
  TalentCardDTO,
  UserSummary,
  VersionDetail,
  VersionSummary,
  Viewer,
} from "@/contracts/domain";
import type { Capability, ProjectRole } from "@/contracts/roles";
import type { AttentionDTO, BrandListItem, DesignDetail, DraftDTO, GarmentUpdateDTO, LibraryAssetDTO } from "@/contracts/domain";

export type { DesignDetail, LibraryAssetDTO, BrandListItem, DraftDTO, AttentionDTO };

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export function isApiError(err: unknown, code?: string): err is ApiRequestError {
  return err instanceof ApiRequestError && (code === undefined || err.code === code);
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
interface RequestOptions {
  signal?: AbortSignal;
  /** Raw body (uploads); sent as-is with its own content type. */
  raw?: BodyInit;
  contentType?: string;
}

async function request<T>(method: Method, path: string, body?: unknown, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let payload: BodyInit | undefined;
  if (opts.raw !== undefined) {
    payload = opts.raw;
    if (opts.contentType) headers["Content-Type"] = opts.contentType;
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers["Content-Type"] = "application/json";
  }
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: payload, credentials: "same-origin", signal: opts.signal, cache: "no-store" });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new ApiRequestError(0, "network", "network error");
  }
  if (res.status === 204) return undefined as T;
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) throw new ApiRequestError(res.status, "internal", res.statusText || "request failed");
  }
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new ApiRequestError(res.status, e?.code ?? "internal", e?.message ?? res.statusText, e?.details);
  }
  return data as T;
}

const qs = (params: Record<string, string | number | undefined | null | string[]>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, x));
    else sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};
const enc = encodeURIComponent;

export const blobUrl = (hash: string) => `/api/blobs/${hash}`;

export const api = {
  auth: {
    signIn: (input: SignInInput) => request<{ viewer: Viewer }>("POST", "/api/auth/signin", input),
    signUp: (input: SignUpInput) => request<{ viewer: Viewer }>("POST", "/api/auth/signup", input),
    signOut: () => request<void>("POST", "/api/auth/signout"),
    demoPersonas: () => request<{ enabled: boolean; personas: DemoPersonaDTO[] }>("GET", "/api/auth/demo"),
    demoSignIn: (handle: string) => request<{ viewer: Viewer }>("POST", "/api/auth/demo", { handle }),
    me: () => request<{ viewer: Viewer | null }>("GET", "/api/me"),
    attention: () => request<AttentionDTO>("GET", "/api/me/attention"),
    updateProfile: (input: UpdateProfileInput) => request<{ viewer: Viewer }>("PATCH", "/api/me", input),
  },
  projects: {
    /** My projects; `can` keeps only those where I hold every capability (builder: ["design.create", "design.edit"]). */
    mine: (opts: { can?: Capability[] } = {}) =>
      request<ProjectSummary[]>("GET", `/api/projects${qs({ can: opts.can?.length ? opts.can.join(",") : undefined })}`),
    create: (input: CreateProjectInput) => request<ProjectDetail>("POST", "/api/projects", input),
    get: (id: string) => request<ProjectDetail>("GET", `/api/projects/${enc(id)}`),
    /** Who I can ask for a review here (same rule as requesting one): members who approve, the brief's house staff. */
    reviewers: (id: string) => request<ReviewerOptionDTO[]>("GET", `/api/projects/${enc(id)}/reviewers`),
    update: (id: string, input: UpdateProjectInput) => request<ProjectDetail>("PATCH", `/api/projects/${enc(id)}`, input),
    activity: (id: string, limit = 50) => request<ActivityDTO[]>("GET", `/api/projects/${enc(id)}/activity${qs({ limit })}`),
    /** Line heads of every piece with states (line board). */
    lineHeads: (id: string) => request<VersionDetail[]>("GET", `/api/projects/${enc(id)}/line`),
    invitations: (id: string) => request<InvitationDTO[]>("GET", `/api/projects/${enc(id)}/invitations`),
    invite: (id: string, input: InviteMemberInput) => request<InvitationDTO>("POST", `/api/projects/${enc(id)}/invitations`, input),
    updateMember: (id: string, userId: string, input: UpdateMemberInput) =>
      request<void>("PATCH", `/api/projects/${enc(id)}/members/${enc(userId)}`, input),
    removeMember: (id: string, userId: string) => request<void>("DELETE", `/api/projects/${enc(id)}/members/${enc(userId)}`),
    designs: (id: string) => request<DesignSummary[]>("GET", `/api/projects/${enc(id)}/designs`),
    createDesign: (id: string, input: CreateDesignInput) => request<DesignDetail>("POST", `/api/projects/${enc(id)}/designs`, input),
    /** "Create a design" (D-023): generate the garment from its spec and create the piece with V1 = spec + look. */
    createGarment: (id: string, input: CreateGarmentDesignInput) =>
      request<CreatedGarmentDesign>("POST", `/api/projects/${enc(id)}/garments`, input),
    /** Studio "Edit design": the generated base for a changed spec (built once per spec per project). */
    garmentAsset: (id: string, input: BuildGarmentAssetInput) =>
      request<GarmentAssetDTO>("POST", `/api/projects/${enc(id)}/garment-assets`, input),
    assets: (id: string) => request<AssetDTO[]>("GET", `/api/projects/${enc(id)}/assets`),
    uploadAsset: (id: string, file: File, kind: AssetKind, name?: string, signal?: AbortSignal) => {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", kind);
      if (name) form.set("name", name);
      return request<AssetDTO>("POST", `/api/projects/${enc(id)}/assets`, undefined, { raw: form, signal });
    },
    /** Upload a captured view (PNG/WebP/JPEG blob) → hash for previews. */
    uploadImage: (id: string, image: Blob, signal?: AbortSignal) =>
      request<{ hash: string; width: number; height: number; contentType: string }>("POST", `/api/projects/${enc(id)}/uploads`, undefined, {
        raw: image,
        contentType: image.type || "image/png",
        signal,
      }),
    presence: (id: string, input: PresenceInput) => request<void>("POST", `/api/projects/${enc(id)}/presence`, input),
  },
  invitations: {
    respond: (id: string, action: "accept" | "decline" | "withdraw") => request<InvitationDTO>("POST", `/api/invitations/${enc(id)}/${action}`),
  },
  tasks: {
    update: (id: string, input: UpdateTaskInput) => request<void>("PATCH", `/api/tasks/${enc(id)}`, input),
  },
  designs: {
    get: (id: string) => request<DesignDetail>("GET", `/api/designs/${enc(id)}`),
    versions: (id: string) => request<VersionSummary[]>("GET", `/api/designs/${enc(id)}/versions`),
    /** 409 version_conflict → err.details = { headVersionId, head: VersionSummary | null } */
    createVersion: (id: string, input: CreateVersionInput) => request<VersionSummary>("POST", `/api/designs/${enc(id)}/versions`, input),
    createAlternative: (id: string, input: CreateAlternativeInput) =>
      request<AlternativeSummary>("POST", `/api/designs/${enc(id)}/alternatives`, input),
    getDraft: (id: string, alternativeId: string) => request<{ draft: DraftDTO | null }>("GET", `/api/designs/${enc(id)}/drafts/${enc(alternativeId)}`),
    saveDraft: (id: string, alternativeId: string, input: SaveDraftInput, signal?: AbortSignal) =>
      request<{ updatedAt: string }>("PUT", `/api/designs/${enc(id)}/drafts/${enc(alternativeId)}`, input, { signal }),
    discardDraft: (id: string, alternativeId: string) => request<void>("DELETE", `/api/designs/${enc(id)}/drafts/${enc(alternativeId)}`),
    notes: (id: string) => request<NoteDTO[]>("GET", `/api/designs/${enc(id)}/notes`),
    createNote: (id: string, input: CreateNoteInput) => request<NoteDTO>("POST", `/api/designs/${enc(id)}/notes`, input),
    reviews: (id: string) => request<ReviewDTO[]>("GET", `/api/designs/${enc(id)}/reviews`),
    /** Update garment file (D-020): a new GLB → a new version on the lane; 409 version_conflict when the lane moved. */
    updateGarment: (id: string, file: File, opts: { alternativeId: string; parentVersionId: string | null; note?: string }, signal?: AbortSignal) => {
      const form = new FormData();
      form.set("file", file);
      form.set("alternativeId", opts.alternativeId);
      if (opts.parentVersionId) form.set("parentVersionId", opts.parentVersionId);
      if (opts.note) form.set("note", opts.note);
      return request<GarmentUpdateDTO>("POST", `/api/designs/${enc(id)}/garment`, undefined, { raw: form, signal });
    },
    requestReview: (id: string, input: RequestReviewInput) => request<ReviewDTO>("POST", `/api/designs/${enc(id)}/reviews`, input),
  },
  versions: {
    get: (id: string, signal?: AbortSignal) => request<VersionDetail>("GET", `/api/versions/${enc(id)}`, undefined, { signal }),
    compare: (from: string, to: string) =>
      request<{ from: VersionDetail; to: VersionDetail; changes: StateChange[] }>("GET", `/api/versions/compare${qs({ from, to })}`),
    restore: (id: string, input: RestoreVersionInput) => request<VersionSummary>("POST", `/api/versions/${enc(id)}/restore`, input),
    attachPreviews: (id: string, input: AttachPreviewsInput) => request<VersionSummary>("POST", `/api/versions/${enc(id)}/previews`, input),
  },
  alternatives: {
    adopt: (id: string, input: AdoptAlternativeInput) => request<VersionSummary>("POST", `/api/alternatives/${enc(id)}/adopt`, input),
    archive: (id: string) => request<AlternativeSummary>("POST", `/api/alternatives/${enc(id)}/archive`),
  },
  notes: {
    resolve: (id: string) => request<NoteDTO>("POST", `/api/notes/${enc(id)}/resolve`),
    reopen: (id: string) => request<NoteDTO>("POST", `/api/notes/${enc(id)}/reopen`),
    /** Re-place a pin (clears needsRepin). */
    repin: (id: string, input: RepinNoteInput) => request<NoteDTO>("PATCH", `/api/notes/${enc(id)}/anchor`, input),
  },
  reviews: {
    get: (id: string) => request<{ review: ReviewDTO; evidence: EvidenceDTO[] }>("GET", `/api/reviews/${enc(id)}`),
    decide: (id: string, input: DecideReviewInput) =>
      request<{ review: ReviewDTO; evidence: EvidenceDTO[] }>("POST", `/api/reviews/${enc(id)}/decisions`, input),
    withdraw: (id: string) => request<ReviewDTO>("POST", `/api/reviews/${enc(id)}/withdraw`),
  },
  briefs: {
    list: (opts: { status?: string[]; brandId?: string[]; role?: ProjectRole; limit?: number } = {}) =>
      request<BriefDTO[]>("GET", `/api/briefs${qs(opts)}`),
    create: (input: BriefDraftInput) => request<BriefDTO>("POST", "/api/briefs", input),
    get: (id: string) => request<BriefDTO>("GET", `/api/briefs/${enc(id)}`),
    update: (id: string, input: UpdateBriefInput) => request<BriefDTO>("PATCH", `/api/briefs/${enc(id)}`, input),
    publish: (id: string, input: PublishBriefInput) => request<BriefDTO>("POST", `/api/briefs/${enc(id)}/publish`, input),
    setStatus: (id: string, input: BriefStatusInput) => request<BriefDTO>("POST", `/api/briefs/${enc(id)}/status`, input),
    teams: (id: string) => request<{ projects: ProjectSummary[]; hiddenCount: number }>("GET", `/api/briefs/${enc(id)}/teams`),
    submissions: (id: string) => request<SubmissionDTO[]>("GET", `/api/briefs/${enc(id)}/submissions`),
    submit: (id: string, input: SubmitToBriefInput) => request<SubmissionDTO>("POST", `/api/briefs/${enc(id)}/submissions`, input),
    shortlist: (id: string) => request<ShortlistEntryDTO[]>("GET", `/api/briefs/${enc(id)}/shortlist`),
    addToShortlist: (id: string, input: ShortlistAddInput) => request<ShortlistEntryDTO>("POST", `/api/briefs/${enc(id)}/shortlist`, input),
    removeFromShortlist: (id: string, userId: string) => request<void>("DELETE", `/api/briefs/${enc(id)}/shortlist${qs({ userId })}`),
    invite: (id: string, input: BriefInvitationInput) => request<InvitationDTO>("POST", `/api/briefs/${enc(id)}/invitations`, input),
  },
  submissions: {
    decide: (id: string, input: DecideSubmissionInput) =>
      request<{ submission: SubmissionDTO; evidenceIds: string[] }>("POST", `/api/submissions/${enc(id)}/decision`, input),
  },
  portfolio: {
    publish: (input: PublishPortfolioInput) => request<PortfolioItemDTO>("POST", "/api/portfolio", input),
    update: (id: string, input: UpdatePortfolioInput) => request<PortfolioItemDTO>("PATCH", `/api/portfolio/${enc(id)}`, input),
    remove: (id: string) => request<void>("DELETE", `/api/portfolio/${enc(id)}`),
    reorder: (itemIds: string[]) => request<void>("POST", "/api/portfolio/order", { itemIds }),
  },
  mentor: {
    verify: (input: MentorVerificationInput) => request<{ evidence: EvidenceDTO | null }>("POST", "/api/mentor-verifications", input),
  },
  evidence: {
    get: (id: string) => request<EvidenceDTO>("GET", `/api/evidence/${enc(id)}`),
  },
  talent: {
    search: (q: TalentQuery = {}) => request<TalentCardDTO[]>("GET", `/api/talent${qs(q as Record<string, string | number | undefined>)}`),
  },
  users: {
    search: (q: { q?: string; role?: ProjectRole; limit?: number } = {}) => request<UserSummary[]>("GET", `/api/users/search${qs(q)}`),
    folio: (handle: string) => request<FolioDTO>("GET", `/api/users/${enc(handle)}/folio`),
  },
  pieces: {
    list: (q: { category?: string; brandId?: string; userId?: string; limit?: number } = {}) =>
      request<PublicPieceDTO[]>("GET", `/api/pieces${qs(q)}`),
  },
  library: {
    list: (kind?: AssetKind) => request<LibraryAssetDTO[]>("GET", `/api/library${qs({ kind })}`),
  },
  brands: {
    list: () => request<BrandListItem[]>("GET", "/api/brands"),
  },
};
