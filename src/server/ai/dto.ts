/** Row → DTO mapping for AI runs and proposals. OWNER: atelier-ai. */
import { and, eq, inArray } from "drizzle-orm";
import type { AiRunDTO, UserSummary } from "@/contracts/domain";
import { designStateSchema, type DesignState } from "@/contracts/design-state";
import { applyPatch } from "@/lib/design-state";
import type { Db } from "@/server/db";
import { alternatives, notes, versions } from "@/server/db/schema";
import { loadUserSummaries } from "@/server/dto/people";
import { parseState } from "@/server/dto/versions";
import type { AiPinnedObservation, AiProposalView } from "@/features/ai/api-types";
import { aiObservationNotes, type AiProposalRow, type AiRunRow } from "./schema";

export function runDTO(row: AiRunRow, people: Map<string, UserSummary>): AiRunDTO {
  const requestedBy = people.get(row.requestedById);
  if (!requestedBy) throw new Error(`requester ${row.requestedById} of run ${row.id} not found`);
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    provider: "codex-cli",
    model: row.model,
    steps: row.steps,
    output: row.status === "succeeded" ? (row.output ?? null) : null,
    dropped: row.dropped,
    error: row.errorCode ? { code: row.errorCode, message: row.errorMessage ?? row.errorCode } : null,
    requestedBy,
    projectId: row.projectId,
    designId: row.designId,
    versionId: row.versionId,
    briefId: row.briefId,
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
  };
}

export function runDTOs(db: Db, rows: AiRunRow[]): AiRunDTO[] {
  const people = loadUserSummaries(
    db,
    rows.map((r) => r.requestedById),
  );
  return rows.map((r) => runDTO(r, people));
}

export function proposalViews(db: Db, rows: AiProposalRow[]): AiProposalView[] {
  if (!rows.length) return [];
  const people = loadUserSummaries(
    db,
    rows.map((r) => r.decidedById),
  );
  const baseIds = [...new Set(rows.map((r) => r.baseVersionId))];
  const numberIds = [...new Set([...baseIds, ...rows.map((r) => r.resultingVersionId).filter((x): x is string => !!x)])];
  const numbers = new Map(
    db
      .select({ id: versions.id, number: versions.number })
      .from(versions)
      .where(inArray(versions.id, numberIds))
      .all()
      .map((v) => [v.id, v.number]),
  );
  const bases = new Map<string, DesignState | null>(
    db
      .select({ id: versions.id, state: versions.state })
      .from(versions)
      .where(inArray(versions.id, baseIds))
      .all()
      .map((v) => {
        try {
          return [v.id, parseState(v)] as const;
        } catch {
          return [v.id, null] as const;
        }
      }),
  );
  // Applied suggestions: is the applied version still its line's head (Undo possible), and was it undone?
  const resultingIds = rows.map((r) => r.resultingVersionId).filter((x): x is string => !!x);
  const heads = new Set<string>();
  const undoneBy = new Map<string, number>(); // applied version id → number of the restore that undid it
  if (resultingIds.length) {
    for (const v of db
      .select({ id: versions.id, alternativeId: versions.alternativeId })
      .from(versions)
      .where(inArray(versions.id, resultingIds))
      .all()) {
      const lane = db.select({ head: alternatives.headVersionId }).from(alternatives).where(eq(alternatives.id, v.alternativeId)).get();
      if (lane?.head === v.id) heads.add(v.id);
    }
    for (const v of db
      .select({ parentId: versions.parentId, restoredFrom: versions.restoredFromVersionId, number: versions.number, origin: versions.origin })
      .from(versions)
      .where(and(inArray(versions.parentId, resultingIds), eq(versions.origin, "restore")))
      .all()) {
      const proposal = rows.find((r) => r.resultingVersionId === v.parentId);
      if (proposal && v.restoredFrom === proposal.baseVersionId && v.parentId) undoneBy.set(v.parentId, v.number);
    }
  }
  return rows
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((r) => {
      const base = bases.get(r.baseVersionId) ?? null;
      let previewState: DesignState | null = null;
      if (base) {
        const parsed = designStateSchema.safeParse(applyPatch(base, r.patch));
        previewState = parsed.success ? parsed.data : null;
      }
      return {
        id: r.id,
        runId: r.runId,
        designId: r.designId,
        baseVersionId: r.baseVersionId,
        title: r.title,
        rationale: r.rationale,
        expectedEffect: r.expectedEffect,
        status: r.status,
        decidedBy: r.decidedById ? (people.get(r.decidedById) ?? null) : null,
        decidedAt: r.decidedAt,
        resultingVersionId: r.resultingVersionId,
        order: r.order,
        patch: r.patch,
        changedPartIds: r.changedPartIds,
        previewState,
        baseVersionNumber: numbers.get(r.baseVersionId) ?? null,
        resultingVersionNumber: r.resultingVersionId ? (numbers.get(r.resultingVersionId) ?? null) : null,
        resultingIsHead: !!r.resultingVersionId && heads.has(r.resultingVersionId),
        undoneVersionNumber: r.resultingVersionId ? (undoneBy.get(r.resultingVersionId) ?? null) : null,
      };
    });
}

export function pinnedObservations(db: Db, runId: string): AiPinnedObservation[] {
  return db
    .select({ observationId: aiObservationNotes.observationId, noteId: aiObservationNotes.noteId, noteNumber: notes.number })
    .from(aiObservationNotes)
    .innerJoin(notes, eq(notes.id, aiObservationNotes.noteId))
    .where(eq(aiObservationNotes.runId, runId))
    .all();
}
