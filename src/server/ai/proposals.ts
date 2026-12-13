/**
 * Human decisions on AI output (architecture §3, §6):
 * - accept a proposal → a NEW version through the platform's createVersion: origin "ai_proposal", aiRunId set,
 *   author = the person who accepted (AI is credited as a tool through origin + aiRunId, never as author);
 * - reject a proposal → recorded with who/when/why;
 * - pin an observation → an AI note (kind "ai", requestedBy = the person) anchored on the garment.
 * OWNER: atelier-ai.
 */
import { and, eq } from "drizzle-orm";
import { creativeReviewSchema } from "@/contracts/ai";
import type { VersionSummary, Viewer } from "@/contracts/domain";
import { designStateSchema } from "@/contracts/design-state";
import { ROLE_CAPABILITIES, type ProjectRole } from "@/contracts/roles";
import type { AnnotationAnchor } from "@/contracts/viewport";
import { applyPatch } from "@/lib/design-state";
import { loadSubject, requireAnyCapability, requireProject } from "@/server/authz";
import { iso, type Ctx } from "@/server/context";
import { alternatives, assets, notes, versions } from "@/server/db/schema";
import { parseState } from "@/server/dto/versions";
import { AppError } from "@/server/errors";
import { createAiNote } from "@/server/services/collab";
import { createVersion, restoreVersion } from "@/server/services/versions";
import type { AiProposalView } from "@/features/ai/api-types";
import { proposalViews } from "./dto";
import { AiError } from "./errors";
import { emitRunUpdate } from "./run-events";
import { aiObservationNotes, aiProposals, aiRuns } from "./schema";

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function loadProposal(ctx: Ctx, proposalId: string) {
  const proposal = ctx.db.select().from(aiProposals).where(eq(aiProposals.id, proposalId)).get();
  if (!proposal) throw new AppError("not_found", "proposal not found");
  return proposal;
}

function notifyRun(ctx: Ctx, runId: string): void {
  const run = ctx.db.select().from(aiRuns).where(eq(aiRuns.id, runId)).get();
  if (!run) return;
  emitRunUpdate({
    id: run.id,
    status: run.status,
    steps: run.steps,
    queuePosition: null,
    error: run.errorCode ? { code: run.errorCode, message: run.errorMessage ?? run.errorCode } : null,
    retryAt: run.errorRetryAt,
  });
  if (run.projectId) ctx.publish({ type: "ai.run.updated", projectId: run.projectId, runId: run.id, status: run.status, step: null });
}

const VERSIONING_ROLES: ProjectRole[] = (Object.keys(ROLE_CAPABILITIES) as ProjectRole[]).filter((r) =>
  ROLE_CAPABILITIES[r].includes("design.version"),
);

export async function acceptProposal(
  ctx: Ctx,
  viewer: Viewer,
  proposalId: string,
  input: { note?: string },
): Promise<{ proposal: AiProposalView; version: VersionSummary }> {
  const proposal = loadProposal(ctx, proposalId);
  const subject = loadSubject(ctx.db, viewer);
  const facts = requireProject(ctx.db, subject, proposal.projectId, "design.version");
  if (proposal.status !== "pending") throw new AiError("proposal_decided", "This proposal was already decided.");

  const base = ctx.db.select().from(versions).where(eq(versions.id, proposal.baseVersionId)).get();
  if (!base) throw new AppError("not_found", "base version not found");
  const lane = ctx.db.select().from(alternatives).where(eq(alternatives.id, base.alternativeId)).get();
  if (!lane || lane.headVersionId !== base.id) {
    throw new AiError("proposal_stale", "The line moved on since this version was reviewed.");
  }
  const state = designStateSchema.parse(applyPatch(parseState(base), proposal.patch));
  const role = (facts.memberRoles ?? []).find((r) => VERSIONING_ROLES.includes(r));
  const note = clip((input.note ?? `${proposal.title}. ${proposal.rationale}`).trim(), 600);

  let version: VersionSummary;
  try {
    version = await createVersion(
      ctx,
      { id: viewer.id },
      {
        designId: proposal.designId,
        alternativeId: base.alternativeId,
        parentVersionId: base.id,
        state,
        note,
        credits: role ? [{ userId: viewer.id, role, contribution: clip(proposal.title, 140) }] : [],
        origin: "ai_proposal",
        aiRunId: proposal.runId,
      },
    );
  } catch (err) {
    if (err instanceof AppError && err.code === "version_conflict") {
      throw new AiError("proposal_stale", "The line moved on since this version was reviewed.");
    }
    throw err;
  }

  const at = iso(ctx);
  // Conditional update: a concurrent accept/reject of the same proposal cannot both win.
  const changed = ctx.db
    .update(aiProposals)
    .set({ status: "accepted", decidedById: viewer.id, decidedAt: at, decisionNote: note, resultingVersionId: version.id, updatedAt: at })
    .where(and(eq(aiProposals.id, proposal.id), eq(aiProposals.status, "pending")))
    .run();
  if (changed.changes === 0) console.warn(`[ai] proposal ${proposal.id} was decided concurrently; version ${version.id} kept`);
  notifyRun(ctx, proposal.runId);
  const [view] = proposalViews(ctx.db, [ctx.db.select().from(aiProposals).where(eq(aiProposals.id, proposal.id)).get()!]);
  return { proposal: view, version };
}

export function rejectProposal(ctx: Ctx, viewer: Viewer, proposalId: string, input: { reason?: string }): AiProposalView {
  const proposal = loadProposal(ctx, proposalId);
  const subject = loadSubject(ctx.db, viewer);
  const facts = requireProject(ctx.db, subject, proposal.projectId, "project.view");
  requireAnyCapability(subject, facts, ["design.version", "review.decide"]);
  if (proposal.status !== "pending") throw new AiError("proposal_decided", "This proposal was already decided.");
  const at = iso(ctx);
  ctx.db
    .update(aiProposals)
    .set({ status: "rejected", decidedById: viewer.id, decidedAt: at, decisionNote: input.reason?.trim() || null, updatedAt: at })
    .where(and(eq(aiProposals.id, proposal.id), eq(aiProposals.status, "pending")))
    .run();
  notifyRun(ctx, proposal.runId);
  return proposalViews(ctx.db, [ctx.db.select().from(aiProposals).where(eq(aiProposals.id, proposal.id)).get()!])[0];
}

/**
 * Undo an applied suggestion: the reviewed version is restored as a NEW version on the same line, parented on the
 * applied one (origin "restore"), so history keeps both and the attribution of the applied version stays. Refuses
 * when the line has moved on since: undoing then would silently drop someone's later work.
 */
export async function undoProposal(
  ctx: Ctx,
  viewer: Viewer,
  proposalId: string,
  input: { note: string },
): Promise<{ proposal: AiProposalView; version: VersionSummary }> {
  const proposal = loadProposal(ctx, proposalId);
  const subject = loadSubject(ctx.db, viewer);
  requireProject(ctx.db, subject, proposal.projectId, "design.version");
  if (proposal.status !== "accepted" || !proposal.resultingVersionId) {
    throw new AppError("invalid_input", "only an applied suggestion can be undone");
  }
  const applied = ctx.db.select().from(versions).where(eq(versions.id, proposal.resultingVersionId)).get();
  if (!applied) throw new AppError("not_found", "applied version not found");
  const lane = ctx.db.select().from(alternatives).where(eq(alternatives.id, applied.alternativeId)).get();
  if (!lane || lane.headVersionId !== applied.id) {
    throw new AiError("proposal_stale", "The line moved on since this suggestion was applied.");
  }
  let version: VersionSummary;
  try {
    version = await restoreVersion(ctx, { id: viewer.id }, proposal.baseVersionId, {
      alternativeId: applied.alternativeId,
      parentVersionId: applied.id,
      note: clip(input.note.trim(), 600),
    });
  } catch (err) {
    if (err instanceof AppError && err.code === "version_conflict") {
      throw new AiError("proposal_stale", "The line moved on since this suggestion was applied.");
    }
    throw err;
  }
  notifyRun(ctx, proposal.runId);
  const [view] = proposalViews(ctx.db, [ctx.db.select().from(aiProposals).where(eq(aiProposals.id, proposal.id)).get()!]);
  return { proposal: view, version };
}

/** Approximate pin position when the person did not place it: the part's bounds, facing the observed view. */
export function approximateAnchor(
  manifestParts: { id: string; bounds: { min: [number, number, number]; max: [number, number, number] } }[],
  partId: string | null,
  view: string | null,
): AnnotationAnchor | null {
  const part = manifestParts.find((p) => p.id === partId);
  if (!part) return null;
  const { min, max } = part.bounds;
  const c: [number, number, number] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  switch (view) {
    case "back":
      return { partId: part.id, position: [c[0], c[1], min[2]], normal: [0, 0, -1], view: null };
    case "left":
      return { partId: part.id, position: [min[0], c[1], c[2]], normal: [-1, 0, 0], view: null };
    case "right":
      return { partId: part.id, position: [max[0], c[1], c[2]], normal: [1, 0, 0], view: null };
    default:
      return { partId: part.id, position: [c[0], c[1], max[2]], normal: [0, 0, 1], view: null };
  }
}

export function pinObservation(
  ctx: Ctx,
  viewer: Viewer,
  runId: string,
  observationId: string,
  input: { anchor?: AnnotationAnchor | null },
): { noteId: string; noteNumber: number; created: boolean } {
  const run = ctx.db.select().from(aiRuns).where(eq(aiRuns.id, runId)).get();
  if (!run || run.kind !== "creative_review" || !run.projectId || !run.designId) throw new AppError("not_found", "run not found");
  const subject = loadSubject(ctx.db, viewer);
  requireProject(ctx.db, subject, run.projectId, "note.create");
  if (run.status !== "succeeded") throw new AppError("conflict", "the review has no result");
  const review = creativeReviewSchema.safeParse(run.output);
  const observation = review.success ? review.data.observations.find((o) => o.id === observationId) : undefined;
  if (!observation) throw new AppError("not_found", "observation not found");

  const existing = ctx.db
    .select()
    .from(aiObservationNotes)
    .where(and(eq(aiObservationNotes.runId, run.id), eq(aiObservationNotes.observationId, observation.id)))
    .get();
  if (existing) {
    const note = ctx.db.select({ number: notes.number }).from(notes).where(eq(notes.id, existing.noteId)).get();
    return { noteId: existing.noteId, noteNumber: note?.number ?? 0, created: false };
  }

  // A person-placed anchor always wins (they may choose a different spot than the observation's part).
  let anchor = input.anchor ?? null;
  if (!anchor && observation.partId) {
    const version = run.versionId ? ctx.db.select({ state: versions.state }).from(versions).where(eq(versions.id, run.versionId)).get() : undefined;
    const assetId = version ? parseState(version).base.assetId : null;
    const asset = assetId ? ctx.db.select({ manifest: assets.manifest }).from(assets).where(eq(assets.id, assetId)).get() : undefined;
    anchor = approximateAnchor(asset?.manifest.parts ?? [], observation.partId, observation.view);
  }

  const body = clip(`${observation.title}\n\n${observation.detail}`, 4000);
  const note = createAiNote(ctx, { id: viewer.id }, { designId: run.designId, versionId: run.versionId, aiRunId: run.id, body, anchor });
  ctx.db
    .insert(aiObservationNotes)
    .values({ runId: run.id, observationId: observation.id, noteId: note.id, createdById: viewer.id, createdAt: iso(ctx) })
    .onConflictDoNothing()
    .run();
  notifyRun(ctx, run.id);
  return { noteId: note.id, noteNumber: note.number, created: true };
}
