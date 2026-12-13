"use client";
/**
 * Where the AI components get their data. The default source talks to /api/ai/**; the specimen page
 * (/internal/ai) provides a fixture source so every state renders without any API call. OWNER: atelier-ai.
 */
import { createContext, useContext, type ReactNode } from "react";
import type { AiRunDTO, VersionSummary } from "@/contracts/domain";
import type { AnnotationAnchor } from "@/contracts/viewport";
import type { AiContextSummary, AiHealth, AiProposalView, AiRunDetail, AiRunRequest } from "./api-types";
import type { RunStreamUpdate } from "./run-update";

export class AiRequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly retryAt: string | null = null,
  ) {
    super(message);
    this.name = "AiRequestError";
  }
}

export interface AiSource {
  health(refresh?: boolean): Promise<AiHealth>;
  start(request: AiRunRequest): Promise<AiRunDetail>;
  get(runId: string): Promise<AiRunDetail>;
  list(filter: {
    projectId?: string;
    versionId?: string;
    designId?: string;
    briefId?: string;
    kind?: AiRunDTO["kind"];
    limit?: number;
  }): Promise<AiRunDTO[]>;
  cancel(runId: string): Promise<AiRunDetail>;
  context(request: AiRunRequest): Promise<AiContextSummary>;
  accept(proposalId: string, note?: string): Promise<{ proposal: AiProposalView; version: VersionSummary }>;
  reject(proposalId: string, reason?: string): Promise<AiProposalView>;
  /** Undo an applied suggestion (restores the reviewed version as a new version on the same line). */
  undo(proposalId: string, note: string): Promise<{ proposal: AiProposalView; version: VersionSummary }>;
  pin(runId: string, observationId: string, anchor: AnnotationAnchor | null): Promise<{ noteId: string; noteNumber: number; created: boolean }>;
  /** Upload a reference image (sketch/photo) for a garment proposal; person-scoped, re-encoded on the server. */
  uploadReference(image: Blob): Promise<{ hash: string; width: number; height: number }>;
  /** Live updates for one run. Returns an unsubscribe function. `onError` → callers fall back to polling. */
  subscribe(runId: string, onUpdate: (update: RunStreamUpdate) => void, onError: () => void): () => void;
}

async function request<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const response = await fetch(url, {
    ...rest,
    credentials: "same-origin",
    headers: json !== undefined ? { "content-type": "application/json", ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (!response.ok) {
    let body: { error?: { code?: string; message?: string; details?: { retryAt?: string } } } | null = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    throw new AiRequestError(
      body?.error?.code ?? "unknown",
      body?.error?.message ?? response.statusText,
      response.status,
      body?.error?.details?.retryAt ?? null,
    );
  }
  return (await response.json()) as T;
}

export const networkSource: AiSource = {
  uploadReference: (image) =>
    request(`/api/ai/references`, { method: "POST", headers: { "content-type": image.type || "application/octet-stream" }, body: image }),
  health: (refresh) => request<AiHealth>(`/api/ai/health${refresh ? "?refresh=1" : ""}`, { cache: "no-store" }),
  start: (body) => request<AiRunDetail>("/api/ai/runs", { method: "POST", json: body }),
  get: (runId) => request<AiRunDetail>(`/api/ai/runs/${encodeURIComponent(runId)}`, { cache: "no-store" }),
  list: async (filter) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filter)) if (value !== undefined) params.set(key, String(value));
    return (await request<{ runs: AiRunDTO[] }>(`/api/ai/runs?${params.toString()}`, { cache: "no-store" })).runs;
  },
  cancel: (runId) => request<AiRunDetail>(`/api/ai/runs/${encodeURIComponent(runId)}/cancel`, { method: "POST" }),
  context: async (body) => (await request<{ context: AiContextSummary }>("/api/ai/context", { method: "POST", json: body })).context,
  accept: (proposalId, note) =>
    request(`/api/ai/proposals/${encodeURIComponent(proposalId)}/accept`, { method: "POST", json: note ? { note } : {} }),
  reject: async (proposalId, reason) =>
    (
      await request<{ proposal: AiProposalView }>(`/api/ai/proposals/${encodeURIComponent(proposalId)}/reject`, {
        method: "POST",
        json: reason ? { reason } : {},
      })
    ).proposal,
  undo: (proposalId, note) => request(`/api/ai/proposals/${encodeURIComponent(proposalId)}/undo`, { method: "POST", json: { note } }),
  pin: (runId, observationId, anchor) =>
    request(`/api/ai/runs/${encodeURIComponent(runId)}/observations/${encodeURIComponent(observationId)}/note`, {
      method: "POST",
      json: { anchor },
    }),
  subscribe(runId, onUpdate, onError) {
    if (typeof EventSource === "undefined") {
      onError();
      return () => undefined;
    }
    const source = new EventSource(`/api/ai/runs/${encodeURIComponent(runId)}/stream`);
    let closed = false;
    source.addEventListener("run", (event) => {
      try {
        onUpdate(JSON.parse((event as MessageEvent<string>).data) as RunStreamUpdate);
      } catch {
        /* malformed frame — ignore */
      }
    });
    source.onerror = () => {
      // The server closes the stream when the run ends; any other error falls back to polling.
      if (closed) return;
      closed = true;
      source.close();
      onError();
    };
    return () => {
      closed = true;
      source.close();
    };
  },
};

const AiSourceContext = createContext<AiSource>(networkSource);

export function AiSourceProvider({ source, children }: { source: AiSource; children: ReactNode }) {
  return <AiSourceContext.Provider value={source}>{children}</AiSourceContext.Provider>;
}

export function useAiSource(): AiSource {
  return useContext(AiSourceContext);
}
