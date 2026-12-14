/**
 * Notes (anchored, threaded, fit notes, resolve) and sign-off reviews (request → decisions → status, evidence on
 * approval). OWNER: atelier-platform.
 */
import { and, eq, inArray, isNull, max, ne } from "drizzle-orm";
import type { Criterion, NoteDTO, ReviewDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { AnnotationAnchor } from "@/contracts/viewport";
import { newId } from "@/lib/ids";
import {
  canViewProject,
  loadProjectFacts,
  loadSubject,
  projectCapabilities,
  requireAnyCapability,
  requireProject,
} from "../authz";
import type { Actor, Ctx } from "../context";
import { writeTx } from "../db";
import {
  alternatives,
  assets,
  briefs,
  designs,
  notes,
  projectMembers,
  reviewDecisions,
  reviewReviewers,
  reviews,
  versions,
} from "../db/schema";
import { noteDTO, reviewDTOs } from "../dto/collab";
import { AppError } from "../errors";
import { recordActivity } from "./activity";
import { recordApprovalEvidence } from "./evidence";
import { lineage } from "./versions";

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

export interface CreateNoteArgs {
  /** Stable id (seed importer only). */
  id?: string;
  designId: string;
  kind: "note" | "fit";
  body: string;
  anchor: AnnotationAnchor | null;
  versionId: string | null;
  parentId: string | null;
  reviewId?: string | null;
}

function designContext(ctx: Ctx, actor: Actor, designId: string) {
  const design = ctx.db.select().from(designs).where(eq(designs.id, designId)).get();
  if (!design) throw new AppError("not_found", "design not found");
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, design.projectId, "project.view");
  return { design, subject, facts };
}

export function createNote(ctx: Ctx, actor: Actor, args: CreateNoteArgs): NoteDTO {
  const { design, subject, facts } = designContext(ctx, actor, args.designId);
  const body = args.body.trim();
  if (!body) throw new AppError("note_invalid", "a note needs text");
  let parent: typeof notes.$inferSelect | undefined;
  if (args.parentId) {
    parent = ctx.db.select().from(notes).where(eq(notes.id, args.parentId)).get();
    if (!parent || parent.designId !== design.id) throw new AppError("not_found", "note not found");
    if (parent.parentId) throw new AppError("note_invalid", "replies are one level deep");
    requireAnyCapability(subject, facts, ["note.create"]);
  } else {
    requireAnyCapability(subject, facts, [args.kind === "fit" ? "note.fit" : "note.create"]);
  }
  if (args.versionId) {
    const v = ctx.db.select({ designId: versions.designId }).from(versions).where(eq(versions.id, args.versionId)).get();
    if (!v || v.designId !== design.id) throw new AppError("not_found", "version not found");
  }
  if (args.reviewId) {
    const r = ctx.db.select({ designId: reviews.designId }).from(reviews).where(eq(reviews.id, args.reviewId)).get();
    if (!r || r.designId !== design.id) throw new AppError("not_found", "review not found");
  }
  const at = ctx.now().toISOString();
  const row = writeTx(ctx.db, (tx) => {
    const number = parent
      ? parent.number
      : (tx
          .select({ n: max(notes.number) })
          .from(notes)
          .where(and(eq(notes.designId, design.id), isNull(notes.parentId)))
          .get()?.n ?? 0) + 1;
    const values = {
      id: args.id ?? newId("not"),
      projectId: design.projectId,
      designId: design.id,
      versionId: args.versionId ?? parent?.versionId ?? null,
      reviewId: args.reviewId ?? parent?.reviewId ?? null,
      kind: parent ? ("note" as const) : args.kind,
      authorId: actor.id,
      requestedById: null,
      aiRunId: null,
      body: body.slice(0, 4000),
      anchor: parent ? null : args.anchor,
      number,
      parentId: parent?.id ?? null,
      needsRepin: false,
      resolvedAt: null,
      resolvedById: null,
      createdAt: at,
      updatedAt: at,
    };
    tx.insert(notes).values(values).run();
    if (!parent)
      recordActivity(tx, ctx, {
        projectId: design.projectId,
        actorId: actor.id,
        verb: "note.created",
        objectId: values.id,
        summary: `${design.title} · ${number}`,
        data: { designId: design.id, kind: values.kind, number },
      });
    return values;
  });
  ctx.publish({ type: "note.created", projectId: design.projectId, designId: design.id, noteId: row.id, authorId: actor.id });
  return noteDTO(ctx.db, row);
}

/**
 * AI observation → note (atelier-ai). Kind "ai", no human author; `requestedBy` is the person who pinned it.
 * Requires note.create in the project.
 */
export function createAiNote(
  ctx: Ctx,
  actor: Actor,
  args: { designId: string; versionId: string | null; aiRunId: string; body: string; anchor: AnnotationAnchor | null },
): NoteDTO {
  const { design, subject, facts } = designContext(ctx, actor, args.designId);
  requireAnyCapability(subject, facts, ["note.create"]);
  if (args.versionId) {
    const v = ctx.db.select({ designId: versions.designId }).from(versions).where(eq(versions.id, args.versionId)).get();
    if (!v || v.designId !== design.id) throw new AppError("not_found", "version not found");
  }
  const at = ctx.now().toISOString();
  const row = writeTx(ctx.db, (tx) => {
    const number =
      (tx
        .select({ n: max(notes.number) })
        .from(notes)
        .where(and(eq(notes.designId, design.id), isNull(notes.parentId)))
        .get()?.n ?? 0) + 1;
    const values = {
      id: newId("not"),
      projectId: design.projectId,
      designId: design.id,
      versionId: args.versionId,
      reviewId: null,
      kind: "ai" as const,
      authorId: null,
      requestedById: actor.id,
      aiRunId: args.aiRunId,
      body: args.body.trim().slice(0, 4000),
      anchor: args.anchor,
      number,
      parentId: null,
      needsRepin: false,
      resolvedAt: null,
      resolvedById: null,
      createdAt: at,
      updatedAt: at,
    };
    tx.insert(notes).values(values).run();
    recordActivity(tx, ctx, {
      projectId: design.projectId,
      actorId: actor.id,
      verb: "note.created",
      objectId: values.id,
      summary: `${design.title} · ${number}`,
      data: { designId: design.id, kind: "ai", number, aiRunId: args.aiRunId },
    });
    return values;
  });
  ctx.publish({ type: "note.created", projectId: design.projectId, designId: design.id, noteId: row.id, authorId: null });
  return noteDTO(ctx.db, row);
}

export function setNoteResolved(ctx: Ctx, actor: Actor, noteId: string, resolved: boolean): NoteDTO {
  const note = ctx.db.select().from(notes).where(eq(notes.id, noteId)).get();
  if (!note) throw new AppError("not_found", "note not found");
  const { subject, facts } = designContext(ctx, actor, note.designId);
  if (note.parentId) throw new AppError("note_invalid", "resolve the thread, not a reply");
  const caps = projectCapabilities(subject, facts);
  if (!(note.authorId === actor.id && caps.includes("note.create")) && !caps.includes("note.resolve"))
    throw new AppError("forbidden", "only the author or someone who resolves notes can do this", { capability: "note.resolve" });
  const at = ctx.now().toISOString();
  ctx.db
    .update(notes)
    .set(resolved ? { resolvedAt: at, resolvedById: actor.id, updatedAt: at } : { resolvedAt: null, resolvedById: null, updatedAt: at })
    .where(eq(notes.id, note.id))
    .run();
  ctx.publish({ type: "note.updated", projectId: note.projectId, designId: note.designId, noteId: note.id });
  return noteDTO(ctx.db, ctx.db.select().from(notes).where(eq(notes.id, note.id)).get()!);
}

/**
 * Re-place a pinned note (after a garment file update, or simply to move it). Clears `needsRepin`.
 * The author or anyone who resolves notes may do it; the part must exist on the garment of the note's lane.
 */
export function repinNote(ctx: Ctx, actor: Actor, noteId: string, anchor: AnnotationAnchor): NoteDTO {
  const note = ctx.db.select().from(notes).where(eq(notes.id, noteId)).get();
  if (!note) throw new AppError("not_found", "note not found");
  const { subject, facts, design } = designContext(ctx, actor, note.designId);
  if (note.parentId) throw new AppError("note_invalid", "replies have no pin");
  const caps = projectCapabilities(subject, facts);
  if (!(note.authorId === actor.id && caps.includes("note.create")) && !caps.includes("note.resolve"))
    throw new AppError("forbidden", "only the author or someone who resolves notes can move this pin", { capability: "note.resolve" });
  if (anchor.partId) {
    // The garment of the note's lane head (or the line head when the note is not tied to a version).
    const laneId = note.versionId
      ? ctx.db.select({ alt: versions.alternativeId }).from(versions).where(eq(versions.id, note.versionId)).get()?.alt
      : undefined;
    const lane = ctx.db
      .select({ head: alternatives.headVersionId })
      .from(alternatives)
      .where(laneId ? eq(alternatives.id, laneId) : and(eq(alternatives.designId, design.id), eq(alternatives.kind, "main")))
      .get();
    const head = lane?.head ? ctx.db.select({ state: versions.state }).from(versions).where(eq(versions.id, lane.head)).get() : undefined;
    const baseId = head ? (JSON.parse(head.state) as { base: { assetId: string } }).base.assetId : design.baseAssetId;
    const garment = ctx.db.select({ manifest: assets.manifest }).from(assets).where(eq(assets.id, baseId)).get();
    if (!garment?.manifest.parts.some((p) => p.id === anchor.partId))
      throw new AppError("note_invalid", "that part is not on this garment", { partId: anchor.partId });
  }
  ctx.db
    .update(notes)
    .set({ anchor, needsRepin: false, updatedAt: ctx.now().toISOString() })
    .where(eq(notes.id, note.id))
    .run();
  ctx.publish({ type: "note.updated", projectId: note.projectId, designId: note.designId, noteId: note.id });
  return noteDTO(ctx.db, ctx.db.select().from(notes).where(eq(notes.id, note.id)).get()!);
}

/* ------------------------------------------------------------------ */
/* Sign-off reviews                                                    */
/* ------------------------------------------------------------------ */

export interface RequestReviewArgs {
  /** Stable id (seed importer only). */
  id?: string;
  designId: string;
  versionId: string;
  baseVersionId: string | null;
  title: string;
  message: string;
  reviewerIds: string[];
  criteria?: Criterion[];
}

/** Normalise weights to integers summing to 100 (largest remainder). */
export function normalizeCriteria(criteria: Criterion[]): Criterion[] {
  if (!criteria.length) return [];
  const total = criteria.reduce((s, c) => s + Math.max(0, c.weight), 0);
  if (total <= 0) throw new AppError("criteria_invalid", "criteria weights must be positive");
  const exact = criteria.map((c) => (Math.max(0, c.weight) / total) * 100);
  const floors = exact.map(Math.floor);
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, frac: x - Math.floor(x) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floors[i] += 1;
    remainder -= 1;
  }
  const ids = new Set<string>();
  return criteria.map((c, i) => {
    if (ids.has(c.id)) throw new AppError("criteria_invalid", "duplicate criterion id", { id: c.id });
    ids.add(c.id);
    return { id: c.id, name: c.name.trim(), description: (c.description ?? "").trim(), weight: floors[i] };
  });
}

/** Members who can decide sign-offs: art directors / house reps on the team, or house members of the brief. */
/** The one reviewer rule: requestReview accepts exactly these people, and GET /api/projects/:id/reviewers lists them. */
export function eligibleReviewer(
  ctx: Ctx,
  projectId: string,
  userId: string,
): { ok: boolean; viaHouse: boolean; reason?: string } {
  const facts = loadProjectFacts(ctx.db, userId, projectId);
  if (!facts) return { ok: false, viaHouse: false, reason: "not_found" };
  const subject = loadSubject(ctx.db, { id: userId });
  if (projectCapabilities(subject, facts).includes("review.decide")) return { ok: true, viaHouse: false };
  if (facts.briefBrandId && subject?.brandIds.includes(facts.briefBrandId)) {
    if (!canViewProject(subject, facts)) return { ok: false, viaHouse: true, reason: "project_private" };
    return { ok: true, viaHouse: true };
  }
  return { ok: false, viaHouse: false, reason: "no_review_capability" };
}

export function requestReview(ctx: Ctx, actor: Actor, args: RequestReviewArgs): ReviewDTO {
  const { design, subject, facts } = designContext(ctx, actor, args.designId);
  requireAnyCapability(subject, facts, ["review.request"]);
  const version = ctx.db.select().from(versions).where(eq(versions.id, args.versionId)).get();
  if (!version || version.designId !== design.id) throw new AppError("not_found", "version not found");
  // One open sign-off per version (security review F10); re-approvals of the same version never add evidence twice
  // (evidence is keyed per approved version and contributor).
  const open = ctx.db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.versionId, version.id), eq(reviews.status, "open")))
    .get();
  if (open) throw new AppError("review_exists", "this version already has an open sign-off", { reviewId: open.id });
  let baseVersionId = args.baseVersionId;
  if (baseVersionId) {
    const base = ctx.db.select({ designId: versions.designId }).from(versions).where(eq(versions.id, baseVersionId)).get();
    if (!base || base.designId !== design.id) throw new AppError("not_found", "base version not found");
  } else {
    // Default comparison: the latest approved ancestor, else the parent.
    const ancestors = lineage(ctx.db, version.id).slice(1);
    const approved = new Set(
      ancestors.length
        ? ctx.db
            .select({ versionId: reviews.versionId })
            .from(reviews)
            .where(and(inArray(reviews.versionId, ancestors.map((a) => a.id)), eq(reviews.status, "approved")))
            .all()
            .map((r) => r.versionId)
        : [],
    );
    baseVersionId = ancestors.find((a) => approved.has(a.id))?.id ?? version.parentId ?? null;
  }
  const reviewerIds = [...new Set(args.reviewerIds)];
  for (const id of reviewerIds) {
    if (id === actor.id) throw new AppError("reviewer_invalid", "you cannot review your own request", { userId: id });
    const check = eligibleReviewer(ctx, design.projectId, id);
    if (!check.ok) throw new AppError("reviewer_invalid", "reviewer cannot sign off in this project", { userId: id, reason: check.reason });
  }
  let criteria: Criterion[] = [];
  if (facts.briefId) {
    criteria = ctx.db.select({ c: briefs.evaluationCriteria }).from(briefs).where(eq(briefs.id, facts.briefId)).get()?.c ?? [];
  } else if (args.criteria?.length) {
    criteria = normalizeCriteria(args.criteria);
  }
  const at = ctx.now().toISOString();
  const id = args.id ?? newId("rev");
  const superseded: string[] = writeTx(ctx.db, (tx) => {
    const older = tx
      .select({ id: reviews.id, versionId: reviews.versionId })
      .from(reviews)
      .innerJoin(versions, eq(versions.id, reviews.versionId))
      .where(and(eq(reviews.designId, design.id), eq(reviews.status, "open"), eq(versions.alternativeId, version.alternativeId), ne(reviews.versionId, version.id)))
      .all()
      .map((r) => r.id);
    if (older.length) tx.update(reviews).set({ status: "superseded", updatedAt: at }).where(inArray(reviews.id, older)).run();
    tx.insert(reviews)
      .values({
        id,
        projectId: design.projectId,
        designId: design.id,
        versionId: version.id,
        baseVersionId,
        title: args.title.trim(),
        message: args.message.trim(),
        status: "open",
        requestedById: actor.id,
        criteria,
        createdAt: at,
        updatedAt: at,
        decidedAt: null,
      })
      .run();
    if (reviewerIds.length) tx.insert(reviewReviewers).values(reviewerIds.map((userId) => ({ reviewId: id, userId }))).run();
    recordActivity(tx, ctx, {
      projectId: design.projectId,
      actorId: actor.id,
      verb: "review.requested",
      objectId: id,
      summary: `${design.title} · V${version.number}`,
      data: { designId: design.id, versionId: version.id, number: version.number },
    });
    return older;
  });
  for (const reviewId of superseded) ctx.publish({ type: "review.updated", projectId: design.projectId, reviewId, status: "superseded" });
  ctx.publish({ type: "review.updated", projectId: design.projectId, reviewId: id, status: "open" });
  return reviewDTOs(ctx.db, [ctx.db.select().from(reviews).where(eq(reviews.id, id)).get()!])[0];
}

export interface DecideReviewArgs {
  /** Stable id (seed importer only). */
  id?: string;
  decision: "approve" | "request_changes" | "comment";
  criteriaScores: { criterionId: string; score: number; note: string }[];
  summary: string;
}

export function decideReview(
  ctx: Ctx,
  actor: Actor,
  reviewId: string,
  args: DecideReviewArgs,
): { review: ReviewDTO; evidenceIds: string[] } {
  const review = ctx.db.select().from(reviews).where(eq(reviews.id, reviewId)).get();
  if (!review) throw new AppError("not_found", "review not found");
  const { design, subject, facts } = designContext(ctx, actor, review.designId);
  const caps = projectCapabilities(subject, facts);
  const listed = !!ctx.db
    .select({ userId: reviewReviewers.userId })
    .from(reviewReviewers)
    .where(and(eq(reviewReviewers.reviewId, review.id), eq(reviewReviewers.userId, actor.id)))
    .get();
  const viaHouse = !!facts.briefBrandId && !!subject?.brandIds.includes(facts.briefBrandId);
  if (!caps.includes("review.decide") && !(listed && viaHouse))
    throw new AppError("forbidden", "you cannot sign off in this project", { capability: "review.decide" });
  if (review.status !== "open") throw new AppError("review_closed", "this sign-off is closed", { status: review.status });
  if (review.requestedById === actor.id && args.decision !== "comment")
    throw new AppError("review_self_approval", "you cannot decide your own sign-off request");

  const criteriaIds = new Set(review.criteria.map((c) => c.id));
  const seen = new Set<string>();
  for (const s of args.criteriaScores) {
    if (!criteriaIds.has(s.criterionId)) throw new AppError("criteria_invalid", "unknown criterion", { criterionId: s.criterionId });
    if (seen.has(s.criterionId)) throw new AppError("criteria_invalid", "criterion scored twice", { criterionId: s.criterionId });
    if (!Number.isInteger(s.score) || s.score < 1 || s.score > 5) throw new AppError("criteria_invalid", "scores are 1–5");
    seen.add(s.criterionId);
  }
  if (args.decision === "approve" && review.criteria.length && seen.size !== criteriaIds.size)
    throw new AppError("criteria_invalid", "an approval scores every criterion", {
      missing: [...criteriaIds].filter((id) => !seen.has(id)),
    });

  const memberRoles =
    ctx.db
      .select({ roles: projectMembers.roles })
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, design.projectId), eq(projectMembers.userId, actor.id)))
      .get()?.roles ?? [];
  const reviewerRole: ProjectRole = memberRoles.includes("art_director")
    ? "art_director"
    : memberRoles.includes("brand_rep") || viaHouse
      ? "brand_rep"
      : (memberRoles[0] ?? "brand_rep");

  const at = ctx.now().toISOString();
  const decisionId = args.id ?? newId("dec");
  const version = ctx.db.select().from(versions).where(eq(versions.id, review.versionId)).get()!;
  const evidenceIds = writeTx(ctx.db, (tx) => {
    tx.insert(reviewDecisions)
      .values({
        id: decisionId,
        reviewId: review.id,
        reviewerId: actor.id,
        reviewerRole,
        decision: args.decision,
        criteriaScores: args.criteriaScores.map((s) => ({ criterionId: s.criterionId, score: s.score, note: (s.note ?? "").trim() })),
        summary: args.summary.trim(),
        createdAt: at,
      })
      .run();
    if (!listed) tx.insert(reviewReviewers).values({ reviewId: review.id, userId: actor.id }).onConflictDoNothing().run();
    let ids: string[] = [];
    if (args.decision === "approve") {
      tx.update(reviews).set({ status: "approved", decidedAt: at, updatedAt: at }).where(eq(reviews.id, review.id)).run();
      ids = recordApprovalEvidence(tx, ctx, {
        reviewId: review.id,
        decisionId,
        version,
        projectId: design.projectId,
        briefId: facts.briefId,
        briefBrandId: facts.briefBrandId,
        reviewerId: actor.id,
        reviewerRole,
        criteria: review.criteria,
        scores: args.criteriaScores,
        summary: args.summary,
      });
    } else if (args.decision === "request_changes") {
      tx.update(reviews).set({ status: "changes_requested", decidedAt: at, updatedAt: at }).where(eq(reviews.id, review.id)).run();
    } else {
      tx.update(reviews).set({ updatedAt: at }).where(eq(reviews.id, review.id)).run();
    }
    recordActivity(tx, ctx, {
      projectId: design.projectId,
      actorId: actor.id,
      verb: "review.decided",
      objectId: review.id,
      summary: `${design.title} · V${version.number}`,
      data: { designId: design.id, decision: args.decision, versionId: version.id },
    });
    return ids;
  });
  const updated = ctx.db.select().from(reviews).where(eq(reviews.id, review.id)).get()!;
  ctx.publish({ type: "review.updated", projectId: design.projectId, reviewId: review.id, status: updated.status });
  if (args.decision === "approve") ctx.publish({ type: "design.updated", projectId: design.projectId, designId: design.id });
  return { review: reviewDTOs(ctx.db, [updated])[0], evidenceIds };
}

export function withdrawReview(ctx: Ctx, actor: Actor, reviewId: string): ReviewDTO {
  const review = ctx.db.select().from(reviews).where(eq(reviews.id, reviewId)).get();
  if (!review) throw new AppError("not_found", "review not found");
  const { subject, facts, design } = designContext(ctx, actor, review.designId);
  const caps = projectCapabilities(subject, facts);
  if (review.requestedById !== actor.id && !caps.includes("project.manage"))
    throw new AppError("forbidden", "only the requester can withdraw", { capability: "review.request" });
  if (review.status !== "open") throw new AppError("review_closed", "this sign-off is closed", { status: review.status });
  const at = ctx.now().toISOString();
  ctx.db.update(reviews).set({ status: "withdrawn", updatedAt: at }).where(eq(reviews.id, review.id)).run();
  ctx.publish({ type: "review.updated", projectId: design.projectId, reviewId: review.id, status: "withdrawn" });
  return reviewDTOs(ctx.db, [{ ...review, status: "withdrawn", updatedAt: at }])[0];
}
