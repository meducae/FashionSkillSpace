/**
 * Briefs (house challenges), submissions, shortlists and brief invitations. OWNER: atelier-platform.
 */
import { and, eq, inArray } from "drizzle-orm";
import { projectPlanSchema, type ProjectPlan } from "@/contracts/ai";
import type { BriefDraftInput, UpdateBriefInput } from "@/contracts/api";
import type { Criterion, InvitationDTO, ShortlistEntryDTO, SubmissionDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { newId } from "@/lib/ids";
import { loadSubject, requireHouse, requireAnyCapability, requireProject } from "../authz";
import type { Actor, Ctx } from "../context";
import { writeTx } from "../db";
import {
  brands,
  briefs,
  designs,
  invitations,
  projects,
  shortlistEntries,
  submissions,
  submissionVersions,
  users,
  versions,
} from "../db/schema";
import { aiRuns } from "../ai/schema";
import { invitationDTOs, shortlistDTOs, submissionDTOs } from "../dto/projects";
import { AppError } from "../errors";
import { recordActivity } from "./activity";
import { normalizeCriteria } from "./collab";
import { recordSelectionEvidence } from "./evidence";

/* ------------------------------------------------------------------ */
/* Briefs                                                              */
/* ------------------------------------------------------------------ */

/**
 * An AI provenance claim must point at a real, finished AI run of the right kind for this brief (security review
 * F7) — content can never be labelled as AI-assisted (or not) arbitrarily.
 */
function assertAiRun(ctx: Ctx, runId: string | null, kind: "project_plan" | "talent_match", briefId: string): void {
  if (!runId) return;
  const run = ctx.db
    .select({ kind: aiRuns.kind, status: aiRuns.status, briefId: aiRuns.briefId })
    .from(aiRuns)
    .where(eq(aiRuns.id, runId))
    .get();
  if (!run || run.kind !== kind || run.briefId !== briefId || run.status !== "succeeded")
    throw new AppError("ai_run_invalid", "the AI run does not belong to this brief", { runId });
}

function houseBrief(ctx: Ctx, actor: Actor, briefId: string) {
  const brief = ctx.db.select().from(briefs).where(eq(briefs.id, briefId)).get();
  if (!brief) throw new AppError("not_found", "brief not found");
  const subject = loadSubject(ctx.db, actor);
  if (!subject?.brandIds.includes(brief.brandId)) {
    // Do not reveal drafts to people outside the house.
    if (brief.status === "draft") throw new AppError("not_found", "brief not found");
    requireHouse(subject, brief.brandId, "brief.manage");
  }
  return { brief, subject };
}

export function createBriefDraft(ctx: Ctx, actor: Actor, input: BriefDraftInput, opts: { id?: string } = {}): { briefId: string } {
  const subject = loadSubject(ctx.db, actor);
  requireHouse(subject, input.brandId, "brief.manage");
  const brand = ctx.db.select().from(brands).where(eq(brands.id, input.brandId)).get();
  if (!brand) throw new AppError("not_found", "house not found");
  const now = ctx.now();
  const at = now.toISOString();
  const id = opts.id ?? newId("brf");
  ctx.db
    .insert(briefs)
    .values({
      id,
      brandId: brand.id,
      title: input.title.trim(),
      summary: input.summary ?? "",
      creativeDirection: input.creativeDirection ?? "",
      targetAudience: input.targetAudience ?? "",
      identity: input.identity ?? brand.identity,
      requirements: input.requirements ?? [],
      deliverables: input.deliverables ?? [],
      opensAt: input.opensAt ?? at,
      submissionDeadline: input.submissionDeadline ?? new Date(now.getTime() + 28 * 86_400_000).toISOString(),
      reviewDate: input.reviewDate ?? null,
      requiredRoles: input.requiredRoles ?? [],
      evaluationCriteria: input.evaluationCriteria?.length ? normalizeCriteria(input.evaluationCriteria as Criterion[]) : [],
      compensation: input.compensation ?? { kind: "recognition", detail: "" },
      ipTerms: input.ipTerms ?? "",
      portfolioPolicy: input.portfolioPolicy ?? "after_decision",
      status: "draft",
      coverUrl: input.coverUrl ?? null,
      plan: null,
      aiPlanRunId: null,
      planApprovedById: null,
      createdById: actor.id,
      publishedAt: null,
      decidedAt: null,
      isSeed: !!ctx.seed,
      createdAt: at,
      updatedAt: at,
    })
    .run();
  return { briefId: id };
}

export function updateBriefDraft(ctx: Ctx, actor: Actor, briefId: string, patch: UpdateBriefInput): void {
  const { brief } = houseBrief(ctx, actor, briefId);
  if (brief.status !== "draft") throw new AppError("brief_not_editable", "only drafts can be edited");
  const set: Partial<typeof briefs.$inferInsert> = { updatedAt: ctx.now().toISOString() };
  for (const key of [
    "title",
    "summary",
    "creativeDirection",
    "targetAudience",
    "identity",
    "requirements",
    "deliverables",
    "opensAt",
    "submissionDeadline",
    "reviewDate",
    "requiredRoles",
    "compensation",
    "ipTerms",
    "portfolioPolicy",
    "coverUrl",
  ] as const) {
    if (patch[key] !== undefined) (set as Record<string, unknown>)[key] = patch[key];
  }
  if (patch.evaluationCriteria !== undefined)
    set.evaluationCriteria = patch.evaluationCriteria.length ? normalizeCriteria(patch.evaluationCriteria as Criterion[]) : [];
  ctx.db.update(briefs).set(set).where(eq(briefs.id, brief.id)).run();
}

/** Validate an approved plan: dependency keys exist, no cycles, milestone keys exist. */
export function validatePlan(plan: ProjectPlan): ProjectPlan {
  const parsed = projectPlanSchema.safeParse(plan);
  if (!parsed.success) throw new AppError("brief_invalid", "plan does not match the contract");
  const p = parsed.data;
  const milestones = new Set(p.milestones.map((m) => m.key));
  const taskKeys = new Set(p.tasks.map((t) => t.key));
  if (milestones.size !== p.milestones.length || taskKeys.size !== p.tasks.length)
    throw new AppError("brief_invalid", "duplicate plan keys");
  for (const t of p.tasks) {
    if (!milestones.has(t.milestoneKey)) throw new AppError("brief_invalid", "task refers to an unknown milestone", { task: t.key });
    for (const d of t.dependsOn) if (!taskKeys.has(d)) throw new AppError("brief_invalid", "unknown task dependency", { task: t.key, dependsOn: d });
  }
  const deps = new Map(p.tasks.map((t) => [t.key, t.dependsOn]));
  const state = new Map<string, 0 | 1 | 2>();
  const visit = (k: string): void => {
    if (state.get(k) === 2) return;
    if (state.get(k) === 1) throw new AppError("brief_invalid", "task dependencies form a cycle", { task: k });
    state.set(k, 1);
    for (const d of deps.get(k) ?? []) visit(d);
    state.set(k, 2);
  };
  for (const k of taskKeys) visit(k);
  return p;
}

/** Publish with the human-edited plan: required roles, criteria and deliverables come from it. */
export function publishBrief(
  ctx: Ctx,
  actor: Actor,
  briefId: string,
  input: { plan: ProjectPlan; aiPlanRunId: string | null },
): void {
  const { brief } = houseBrief(ctx, actor, briefId);
  if (brief.status !== "draft") throw new AppError("brief_not_editable", "already published");
  assertAiRun(ctx, input.aiPlanRunId, "project_plan", brief.id);
  const plan = validatePlan(input.plan);
  const criteria = normalizeCriteria(
    plan.evaluationCriteria.map((c) => ({ id: c.key, name: c.name, description: c.description, weight: c.weight })),
  );
  const at = ctx.now().toISOString();
  if (!brief.title.trim() || !brief.summary.trim()) throw new AppError("brief_invalid", "a brief needs a title and summary");
  if (brief.submissionDeadline <= at) throw new AppError("brief_invalid", "the submission deadline is in the past");
  ctx.db
    .update(briefs)
    .set({
      plan: { ...plan, evaluationCriteria: plan.evaluationCriteria.map((c, i) => ({ ...c, weight: criteria[i].weight })) },
      aiPlanRunId: input.aiPlanRunId,
      planApprovedById: actor.id,
      requiredRoles: plan.roles.map((r) => ({ role: r.role, count: r.count })),
      evaluationCriteria: criteria,
      deliverables: plan.deliverables.length ? plan.deliverables : brief.deliverables,
      status: "open",
      publishedAt: at,
      updatedAt: at,
    })
    .where(eq(briefs.id, brief.id))
    .run();
}

export function setBriefStatus(ctx: Ctx, actor: Actor, briefId: string, status: "reviewing" | "closed"): void {
  const { brief } = houseBrief(ctx, actor, briefId);
  const allowed: Record<string, string[]> = { open: ["reviewing", "closed"], reviewing: ["closed"] };
  if (!(allowed[brief.status] ?? []).includes(status))
    throw new AppError("brief_transition", `cannot move a ${brief.status} brief to ${status}`);
  const at = ctx.now().toISOString();
  ctx.db
    .update(briefs)
    .set({ status, updatedAt: at, ...(status === "closed" ? { decidedAt: at } : {}) })
    .where(eq(briefs.id, brief.id))
    .run();
}

/* ------------------------------------------------------------------ */
/* Submissions                                                         */
/* ------------------------------------------------------------------ */

export function submitToBrief(
  ctx: Ctx,
  actor: Actor,
  briefId: string,
  input: { projectId: string; statement: string; versionIds: string[]; id?: string },
): SubmissionDTO {
  const brief = ctx.db.select().from(briefs).where(eq(briefs.id, briefId)).get();
  if (!brief || brief.status === "draft") throw new AppError("not_found", "brief not found");
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, input.projectId, "project.view");
  requireAnyCapability(subject, facts, ["review.request", "project.manage"]);
  if (facts.briefId !== brief.id) throw new AppError("submission_invalid", "this project was not started for this brief");
  const at = ctx.now().toISOString();
  if (brief.status !== "open" || brief.submissionDeadline < at) throw new AppError("brief_closed", "submissions are closed");
  const ids = [...new Set(input.versionIds)];
  const rows = ids.length
    ? ctx.db
        .select({ id: versions.id, projectId: designs.projectId })
        .from(versions)
        .innerJoin(designs, eq(designs.id, versions.designId))
        .where(inArray(versions.id, ids))
        .all()
    : [];
  if (rows.length !== ids.length || rows.some((r) => r.projectId !== input.projectId))
    throw new AppError("submission_invalid", "submitted versions must belong to the project");
  const existing = ctx.db
    .select()
    .from(submissions)
    .where(and(eq(submissions.briefId, brief.id), eq(submissions.projectId, input.projectId)))
    .get();
  if (existing && existing.status !== "submitted") throw new AppError("submission_decided", "the house already decided on this submission");
  const id = existing?.id ?? input.id ?? newId("sub");
  writeTx(ctx.db, (tx) => {
    if (existing) {
      tx.update(submissions).set({ statement: input.statement.trim(), updatedAt: at }).where(eq(submissions.id, id)).run();
      tx.delete(submissionVersions).where(eq(submissionVersions.submissionId, id)).run();
    } else {
      tx.insert(submissions)
        .values({
          id,
          briefId: brief.id,
          projectId: input.projectId,
          statement: input.statement.trim(),
          status: "submitted",
          brandFeedback: null,
          submittedById: actor.id,
          decidedById: null,
          decidedAt: null,
          createdAt: at,
          updatedAt: at,
        })
        .run();
    }
    tx.insert(submissionVersions)
      .values(ids.map((versionId, order) => ({ submissionId: id, versionId, order })))
      .run();
    // Submitting shares the work with the brief's house (private → brief visibility), as the UI explains.
    const project = tx.select().from(projects).where(eq(projects.id, input.projectId)).get()!;
    tx.update(projects)
      .set({ status: "submitted", visibility: project.visibility === "private" ? "brief" : project.visibility, updatedAt: at })
      .where(eq(projects.id, input.projectId))
      .run();
    if (!existing)
      recordActivity(tx, ctx, { projectId: input.projectId, actorId: actor.id, verb: "submission.created", objectId: id, summary: brief.title });
    return null;
  });
  return submissionDTOs(ctx.db, [ctx.db.select().from(submissions).where(eq(submissions.id, id)).get()!])[0];
}

const SUBMISSION_TRANSITIONS: Record<string, string[]> = {
  submitted: ["shortlisted", "selected", "declined"],
  shortlisted: ["selected", "declined"],
};

export function decideSubmission(
  ctx: Ctx,
  actor: Actor,
  submissionId: string,
  input: { status: "shortlisted" | "selected" | "declined"; feedback: string },
): { submission: SubmissionDTO; evidenceIds: string[] } {
  const sub = ctx.db.select().from(submissions).where(eq(submissions.id, submissionId)).get();
  if (!sub) throw new AppError("not_found", "submission not found");
  const brief = ctx.db.select().from(briefs).where(eq(briefs.id, sub.briefId)).get()!;
  const subject = loadSubject(ctx.db, actor);
  if (!subject?.brandIds.includes(brief.brandId)) throw new AppError("not_found", "submission not found");
  requireHouse(subject, brief.brandId, "submission.decide");
  // Conflict of interest (security review F9): a house member may liaise with a team (sign-offs as brand rep), but
  // never decides on a submission containing work they authored or are credited on.
  const ownWork = ctx.db
    .select({ authorId: versions.authorId, credits: versions.credits })
    .from(versions)
    .innerJoin(designs, eq(designs.id, versions.designId))
    .where(eq(designs.projectId, sub.projectId))
    .all()
    .some((v) => v.authorId === actor.id || v.credits.some((c) => c.userId === actor.id));
  if (ownWork) throw new AppError("conflict_of_interest", "this submission contains your own work");
  if (!(SUBMISSION_TRANSITIONS[sub.status] ?? []).includes(input.status))
    throw new AppError("submission_transition", `cannot move a ${sub.status} submission to ${input.status}`);
  const at = ctx.now().toISOString();
  const evidenceIds = writeTx(ctx.db, (tx) => {
    tx.update(submissions)
      .set({ status: input.status, brandFeedback: input.feedback.trim() || sub.brandFeedback, decidedById: actor.id, decidedAt: at, updatedAt: at })
      .where(eq(submissions.id, sub.id))
      .run();
    if (input.status === "declined") return [] as string[];
    return recordSelectionEvidence(tx, ctx, {
      submissionId: sub.id,
      projectId: sub.projectId,
      briefId: sub.briefId,
      status: input.status,
      deciderId: actor.id,
      feedback: input.feedback,
    });
  });
  return {
    submission: submissionDTOs(ctx.db, [ctx.db.select().from(submissions).where(eq(submissions.id, sub.id)).get()!])[0],
    evidenceIds,
  };
}

/* ------------------------------------------------------------------ */
/* Shortlist & brief invitations (talent outreach)                     */
/* ------------------------------------------------------------------ */

export function addToShortlist(
  ctx: Ctx,
  actor: Actor,
  briefId: string,
  input: { userId: string; note: string; aiRunId: string | null },
): ShortlistEntryDTO {
  const { brief } = houseBrief(ctx, actor, briefId);
  if (!ctx.db.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).get())
    throw new AppError("not_found", "person not found");
  assertAiRun(ctx, input.aiRunId, "talent_match", brief.id);
  const at = ctx.now().toISOString();
  ctx.db
    .insert(shortlistEntries)
    .values({ id: newId("shl"), briefId: brief.id, userId: input.userId, note: input.note.trim(), aiRunId: input.aiRunId, addedById: actor.id, createdAt: at })
    .onConflictDoUpdate({ target: [shortlistEntries.briefId, shortlistEntries.userId], set: { note: input.note.trim(), aiRunId: input.aiRunId } })
    .run();
  const row = ctx.db
    .select()
    .from(shortlistEntries)
    .where(and(eq(shortlistEntries.briefId, brief.id), eq(shortlistEntries.userId, input.userId)))
    .get()!;
  return shortlistDTOs(ctx.db, [row])[0];
}

export function removeFromShortlist(ctx: Ctx, actor: Actor, briefId: string, userId: string): void {
  const { brief } = houseBrief(ctx, actor, briefId);
  ctx.db.delete(shortlistEntries).where(and(eq(shortlistEntries.briefId, brief.id), eq(shortlistEntries.userId, userId))).run();
}

export function shortlistFor(ctx: Ctx, actor: Actor, briefId: string): ShortlistEntryDTO[] {
  const { brief } = houseBrief(ctx, actor, briefId);
  const rows = ctx.db.select().from(shortlistEntries).where(eq(shortlistEntries.briefId, brief.id)).all();
  return shortlistDTOs(ctx.db, rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
}

export function inviteToBrief(
  ctx: Ctx,
  actor: Actor,
  briefId: string,
  input: { userId: string; roles: ProjectRole[]; message: string },
): InvitationDTO {
  const { brief } = houseBrief(ctx, actor, briefId);
  if (brief.status !== "open") throw new AppError("brief_closed", "the brief is not open");
  if (!ctx.db.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).get())
    throw new AppError("not_found", "person not found");
  const pending = ctx.db
    .select({ id: invitations.id })
    .from(invitations)
    .where(and(eq(invitations.briefId, brief.id), eq(invitations.userId, input.userId), eq(invitations.status, "pending")))
    .get();
  if (pending) throw new AppError("member_exists", "an invitation is already pending");
  const row = {
    id: newId("inv"),
    kind: "brief" as const,
    projectId: null,
    briefId: brief.id,
    userId: input.userId,
    roles: [...new Set(input.roles)],
    message: input.message.trim(),
    invitedById: actor.id,
    status: "pending" as const,
    isSeed: !!ctx.seed,
    createdAt: ctx.now().toISOString(),
    respondedAt: null,
  };
  ctx.db.insert(invitations).values(row).run();
  return invitationDTOs(ctx.db, [row])[0];
}

export function submissionsForBrief(ctx: Ctx, actor: Actor | null, briefId: string): SubmissionDTO[] {
  const brief = ctx.db.select().from(briefs).where(eq(briefs.id, briefId)).get();
  if (!brief) throw new AppError("not_found", "brief not found");
  const subject = loadSubject(ctx.db, actor);
  const house = !!subject?.brandIds.includes(brief.brandId);
  if (brief.status === "draft" && !house) throw new AppError("not_found", "brief not found");
  let rows = ctx.db.select().from(submissions).where(eq(submissions.briefId, brief.id)).all();
  if (!house) {
    // A team sees only its own submission.
    const mine = new Set(
      rows
        .filter((s) => {
          try {
            const f = requireProject(ctx.db, subject, s.projectId, "project.view");
            return f.memberRoles !== null;
          } catch {
            return false;
          }
        })
        .map((s) => s.id),
    );
    rows = rows.filter((s) => mine.has(s.id));
  }
  return submissionDTOs(ctx.db, rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
}
