/**
 * Client adapter for every workspace / project / review mutation and on-demand read.
 * ONE file on purpose: endpoint paths follow the request sent to atelier-platform; when its typed fetchers in
 * src/client land, this file delegates to them and nothing else in the feature changes.
 */
import type { DesignState, StandardView } from "@/contracts/design-state";
import type { AnnotationAnchor } from "@/contracts/viewport";
import type {
  AlternativeKind,
  AlternativeSummary,
  AssetDTO,
  DesignSummary,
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
  try {
    res = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body instanceof FormData || body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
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
  kind: NoteKind;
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
  uploadPreview: (projectId: string, png: Blob, view: StandardView) => {
    const form = new FormData();
    form.set("file", png, `${view}.png`);
    form.set("purpose", "version_preview");
    return request<{ hash: string }>("POST", `/api/projects/${enc(projectId)}/blobs`, form);
  },
  createVersion: (designId: string, input: CreateVersionInput) =>
    request<VersionSummary>("POST", `/api/designs/${enc(designId)}/versions`, input),
  restoreVersion: (versionId: string, input: { alternativeId: string; parentVersionId: string | null }) =>
    request<VersionSummary>("POST", `/api/versions/${enc(versionId)}/restore`, input),

  /* alternatives */
  createAlternative: (designId: string, input: { name: string; kind: AlternativeKind; fromVersionId: string }) =>
    request<AlternativeSummary>("POST", `/api/designs/${enc(designId)}/alternatives`, input),
  adoptAlternative: (alternativeId: string, input: { expectedLineHeadId: string | null }) =>
    request<VersionSummary>("POST", `/api/alternatives/${enc(alternativeId)}/adopt`, input),
  archiveAlternative: (alternativeId: string) =>
    request<AlternativeSummary>("POST", `/api/alternatives/${enc(alternativeId)}/archive`),

  /* notes */
  createNote: (designId: string, input: CreateNoteInput) =>
    request<NoteDTO>("POST", `/api/designs/${enc(designId)}/notes`, input),
  resolveNote: (noteId: string) => request<NoteDTO>("POST", `/api/notes/${enc(noteId)}/resolve`),
  reopenNote: (noteId: string) => request<NoteDTO>("POST", `/api/notes/${enc(noteId)}/reopen`),

  /* sign-off */
  requestReview: (
    designId: string,
    input: { versionId: string; baseVersionId: string | null; title: string; message: string; reviewerIds: string[] },
  ) => request<ReviewDTO>("POST", `/api/designs/${enc(designId)}/reviews`, input),
  decideReview: (reviewId: string, input: ReviewDecisionInput) =>
    request<ReviewDTO>("POST", `/api/reviews/${enc(reviewId)}/decisions`, input),

  /* pieces & assets (project page) */
  createDesign: (projectId: string, input: { title: string; category: string; assetId: string }) =>
    request<DesignSummary>("POST", `/api/projects/${enc(projectId)}/designs`, input),
  uploadAsset: (projectId: string, file: File) => {
    const form = new FormData();
    form.set("file", file, file.name);
    form.set("kind", "garment");
    return request<AssetDTO>("POST", `/api/projects/${enc(projectId)}/assets`, form);
  },
};

export type WorkspaceApi = typeof api;
