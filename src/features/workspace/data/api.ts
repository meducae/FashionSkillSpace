/**
 * Client adapter for every workspace / project / review mutation and on-demand read.
 * ONE file on purpose: endpoint paths follow the request sent to atelier-platform; when its typed fetchers in
 * src/client land, this file delegates to them and nothing else in the feature changes.
 */
import type { DesignState, StandardView } from "@/contracts/design-state";
import type { AnnotationAnchor } from "@/contracts/viewport";
import type { ReviewerOptionDTO } from "@/contracts/api";
import type { GarmentAssetDTO } from "@/contracts/garment-api";
import type { GarmentSpec } from "@/contracts/garment";
import type {
  AlternativeKind,
  AlternativeSummary,
  AssetDTO,
  GarmentUpdateDTO,
  DesignSummary,
  EvidenceDTO,
  NoteDTO,
  NoteKind,
  ReviewDTO,
  VersionCredit,
  VersionDetail,
  VersionSummary,
} from "@/contracts/domain";

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly offline = false,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  const raw = body instanceof Blob;
  try {
    res = await fetch(url, {
      method,
      credentials: "same-origin",
      headers:
        body instanceof FormData || body === undefined
          ? undefined
          : { "content-type": raw ? (body as Blob).type || "application/octet-stream" : "application/json" },
      body: body === undefined ? undefined : body instanceof FormData || raw ? (body as BodyInit) : JSON.stringify(body),
    });
  } catch {
    throw new ApiRequestError(0, "network", "Network unavailable", undefined, true);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    throw new ApiRequestError(res.status, err?.code ?? `http_${res.status}`, err?.message ?? res.statusText, err?.details);
  }
  return json as T;
}

const enc = encodeURIComponent;

export interface CreateVersionInput {
  alternativeId: string;
  parentVersionId: string | null;
  state: DesignState;
  note: string;
  credits: VersionCredit[];
  previews: { view: StandardView; hash: string; width: number; height: number }[];
}

export interface CreateNoteInput {
  kind: Exclude<NoteKind, "ai">;
  body: string;
  anchor: AnnotationAnchor | null;
  versionId: string | null;
  parentId: string | null;
}

export interface ReviewDecisionInput {
  decision: "approve" | "request_changes" | "comment";
  criteriaScores: { criterionId: string; score: number; note: string }[];
  summary: string;
}

export const api = {
  /* drafts (private autosave) */
  saveDraft: (designId: string, alternativeId: string, state: DesignState, baseVersionId: string | null) =>
    request<{ updatedAt: string }>("PUT", `/api/designs/${enc(designId)}/drafts/${enc(alternativeId)}`, {
      state,
      baseVersionId,
    }),
  discardDraft: (designId: string, alternativeId: string) =>
    request<void>("DELETE", `/api/designs/${enc(designId)}/drafts/${enc(alternativeId)}`),

  /* versions */
  getVersion: (versionId: string) => request<VersionDetail>("GET", `/api/versions/${enc(versionId)}`),
  /** Raw image body (PNG/WebP/JPEG ≤ 8 MB) → content-addressed blob in the project. */
  uploadPreview: (projectId: string, png: Blob) =>
    request<{ hash: string; width: number; height: number }>("POST", `/api/projects/${enc(projectId)}/uploads`, png),
  attachPreviews: (versionId: string, previews: CreateVersionInput["previews"]) =>
    request<VersionSummary>("POST", `/api/versions/${enc(versionId)}/previews`, { previews }),
  createVersion: (designId: string, input: CreateVersionInput) =>
    request<VersionSummary>("POST", `/api/designs/${enc(designId)}/versions`, input),
  restoreVersion: (versionId: string, input: { alternativeId: string; parentVersionId: string | null; note?: string }) =>
    request<VersionSummary>("POST", `/api/versions/${enc(versionId)}/restore`, input),

  /* alternatives */
  createAlternative: (designId: string, input: { name: string; kind: AlternativeKind; fromVersionId: string }) =>
    request<AlternativeSummary>("POST", `/api/designs/${enc(designId)}/alternatives`, input),
  adoptAlternative: (alternativeId: string, input: { expectedLineHeadId: string | null; note?: string }) =>
    request<VersionSummary>("POST", `/api/alternatives/${enc(alternativeId)}/adopt`, input),
  archiveAlternative: (alternativeId: string) =>
    request<AlternativeSummary>("POST", `/api/alternatives/${enc(alternativeId)}/archive`),

  /* notes */
  createNote: (designId: string, input: CreateNoteInput) =>
    request<NoteDTO>("POST", `/api/designs/${enc(designId)}/notes`, input),
  resolveNote: (noteId: string) => request<NoteDTO>("POST", `/api/notes/${enc(noteId)}/resolve`),
  reopenNote: (noteId: string) => request<NoteDTO>("POST", `/api/notes/${enc(noteId)}/reopen`),

  /* sign-off */
  /**
   * Edit design (D-023): build — or reuse, for the same spec in this project — the generated base for a changed spec.
   * 422 garment_incompatible { issues } when the spec cannot be built.
   */
  buildGarmentAsset: (projectId: string, spec: GarmentSpec, designId?: string) =>
    // designId names the new base after the piece ("Oxblood wrap coat · V2").
    request<GarmentAssetDTO>("POST", `/api/projects/${enc(projectId)}/garment-assets`, { spec, ...(designId ? { designId } : {}) }),
  /** Who may decide a review of this project's work: members with review.decide and, for brief projects, the house. */
  reviewers: (projectId: string) => request<ReviewerOptionDTO[]>("GET", `/api/projects/${enc(projectId)}/reviewers`),
  requestReview: (
    designId: string,
    input: {
      versionId: string;
      baseVersionId: string | null;
      title: string;
      message: string;
      reviewerIds: string[];
      criteria?: { id: string; name: string; description: string; weight: number }[];
    },
  ) => request<ReviewDTO>("POST", `/api/designs/${enc(designId)}/reviews`, input),
  decideReview: (reviewId: string, input: ReviewDecisionInput) =>
    request<{ review: ReviewDTO; evidence: EvidenceDTO[] }>("POST", `/api/reviews/${enc(reviewId)}/decisions`, input),
  withdrawReview: (reviewId: string) => request<ReviewDTO>("POST", `/api/reviews/${enc(reviewId)}/withdraw`),

  /* realtime presence */
  setPresence: (projectId: string, location: { designId: string | null; versionId: string | null }) =>
    request<void>("POST", `/api/projects/${enc(projectId)}/presence`, location),

  /* mentor verification (project page) */
  verifyContribution: (input: { projectId: string; userId: string; skills: string[]; statement: string }) =>
    request<{ evidence: unknown }>("POST", `/api/mentor-verifications`, input),

  /* pieces & assets (project page) */
  createDesign: (projectId: string, input: { title: string; category: string; assetId: string }) =>
    request<DesignSummary>("POST", `/api/projects/${enc(projectId)}/designs`, input),
  uploadAsset: (projectId: string, file: File, opts: { name?: string; category?: string } = {}) => {
    const form = new FormData();
    form.set("file", file, file.name);
    form.set("kind", "garment");
    if (opts.name) form.set("name", opts.name);
    if (opts.category) form.set("category", opts.category);
    return request<AssetDTO>("POST", `/api/projects/${enc(projectId)}/assets`, form);
  },
  updateGarment: (designId: string, file: File, input: { alternativeId: string; parentVersionId: string | null; note?: string }) => {
    const form = new FormData();
    form.set("file", file, file.name);
    form.set("alternativeId", input.alternativeId);
    if (input.parentVersionId) form.set("parentVersionId", input.parentVersionId);
    if (input.note?.trim()) form.set("note", input.note.trim());
    return request<GarmentUpdateDTO>("POST", `/api/designs/${enc(designId)}/garment`, form);
  },
  /** Re-pin a note whose part is gone after a garment update (clears needsRepin). */
  repinNote: (noteId: string, anchor: AnnotationAnchor) => request<NoteDTO>("PATCH", `/api/notes/${enc(noteId)}/anchor`, { anchor }),
};

export type WorkspaceApi = typeof api;
