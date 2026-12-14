/**
 * Fixture data source for the /internal/ai specimen page: answers every AiSource call from static fixtures,
 * never touches the network, never emits live updates (states are frozen for screenshots). OWNER: atelier-ai.
 */
import type { AiRunDTO, VersionSummary } from "@/contracts/domain";
import type { AiContextSummary, AiHealth, AiRunDetail } from "../api-types";
import { AiRequestError, type AiSource } from "../source";
import { FX_PEOPLE } from "./fixtures";

export function fixtureSource(opts: {
  health: AiHealth;
  detail?: AiRunDetail | null;
  history?: AiRunDTO[];
  context?: AiContextSummary | null;
}): AiSource {
  const notAvailable = () => Promise.reject(new AiRequestError("forbidden", "specimen", 403));
  return {
    health: () => Promise.resolve(opts.health),
    start: () => (opts.detail ? Promise.resolve(opts.detail) : notAvailable()),
    get: () => (opts.detail ? Promise.resolve(opts.detail) : notAvailable()),
    list: () => Promise.resolve(opts.history ?? (opts.detail ? [opts.detail.run] : [])),
    cancel: () => (opts.detail ? Promise.resolve(opts.detail) : notAvailable()),
    context: () => (opts.context ? Promise.resolve(opts.context) : notAvailable()),
    accept: (proposalId) => {
      const proposal = opts.detail?.proposals.find((p) => p.id === proposalId);
      if (!proposal) return notAvailable();
      const version = {
        id: "specimen-v8",
        designId: proposal.designId,
        alternativeId: "specimen-line",
        number: 8,
        hash: "0".repeat(64),
        stateHash: "0".repeat(64),
        note: proposal.title,
        author: FX_PEOPLE.designer,
        credits: [],
        origin: "ai_proposal",
        aiRunId: proposal.runId,
        restoredFromVersionId: null,
        adoptedFromVersionId: null,
        parentId: proposal.baseVersionId,
        previews: [],
        approved: false,
        createdAt: new Date().toISOString(),
      } satisfies VersionSummary;
      return Promise.resolve({ proposal: { ...proposal, status: "accepted" as const }, version });
    },
    reject: (proposalId) => {
      const proposal = opts.detail?.proposals.find((p) => p.id === proposalId);
      return proposal ? Promise.resolve({ ...proposal, status: "rejected" as const }) : notAvailable();
    },
    // The specimen board stores nothing: a reference upload answers like a server that refuses it.
    uploadReference: () => Promise.reject(new AiRequestError("forbidden", "specimen", 403)),
    // The specimen board cannot create versions; Undo answers like a server that refuses.
    undo: () => Promise.reject(new AiRequestError("proposal_stale", "specimen", 409)),
    pin: () => Promise.resolve({ noteId: "specimen-note", noteNumber: 5, created: true }),
    subscribe: () => () => undefined,
  };
}
