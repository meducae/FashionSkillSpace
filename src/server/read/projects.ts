/** Reads for projects, activity, credits, invitations, studio queues. OWNER: atelier-platform. */
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type {
  ActivityDTO,
  AttentionDTO,
  InvitationDTO,
  ProjectCreditDTO,
  ProjectDetail,
  ProjectSummary,
  ReviewDTO,
  ReviewStatus,
} from "@/contracts/domain";
import type { ReviewerOptionDTO } from "@/contracts/api";
import type { Capability, ProjectRole } from "@/contracts/roles";
import { canViewProject, loadProjectFacts, loadProjectFactsMany, loadSubject, projectCapabilities, visibleProjectsCondition } from "../authz";
import type { Actor, Ctx } from "../context";
import { activity, brandMembers, brands, designs, invitations, notes, projectMembers, projects, reviewReviewers, reviews, versions } from "../db/schema";
import { noteThreads, reviewDTOs } from "../dto/collab";
import { loadUserSummaries } from "../dto/people";
import { activityDTOs, invitationDTOs, projectDetail, projectSummaries } from "../dto/projects";
import { approvedVersionIds } from "../dto/versions";
import { AppError } from "../errors";
import { eligibleReviewer } from "../services/collab";

export function readProjectDetail(ctx: Ctx, actor: Actor | null, projectId: string): ProjectDetail | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  const row = ctx.db.select().from(projects).where(eq(projects.id, projectId)).get()!;
  return projectDetail(ctx.db, row, subject, facts);
}

/** Projects the actor is a member of, most recently updated first. */
/**
 * The actor's projects (member or owner), most recently updated first. With `can`, only projects where the actor
 * holds every listed capability right now (archived projects grant no write capability): the garment builder's
 * "add to project" list uses `design.create` + `design.edit`.
 */
export function readMyProjects(ctx: Ctx, actor: Actor | null, opts: { can?: readonly Capability[] } = {}): ProjectSummary[] {
  if (!actor) return [];
  let rows = ctx.db
    .select()
    .from(projects)
    .where(sql`${projects.id} IN (SELECT ${projectMembers.projectId} FROM ${projectMembers} WHERE ${projectMembers.userId} = ${actor.id})`)
    .orderBy(desc(projects.updatedAt))
    .all();
  const can = opts.can ?? [];
  if (can.length) {
    const subject = loadSubject(ctx.db, actor);
    const facts = loadProjectFactsMany(ctx.db, actor.id, rows.map((r) => r.id));
    rows = rows.filter((r) => {
      const f = facts.get(r.id);
      if (!f) return false;
      const caps = projectCapabilities(subject, f);
      return can.every((c) => caps.includes(c));
    });
  }
  return projectSummaries(ctx.db, rows);
}

/** Projects visible to the actor (public ones for everyone), most recently updated first. */
export function readVisibleProjects(ctx: Ctx, actor: Actor | null, opts: { limit?: number; publicOnly?: boolean } = {}): ProjectSummary[] {
  const subject = loadSubject(ctx.db, actor);
  const rows = ctx.db
    .select()
    .from(projects)
    .where(opts.publicOnly ? eq(projects.visibility, "public") : visibleProjectsCondition(subject))
    .orderBy(desc(projects.updatedAt))
    .limit(Math.min(opts.limit ?? 60, 200))
    .all();
  return projectSummaries(ctx.db, rows);
}

export function readProjectActivity(ctx: Ctx, actor: Actor | null, projectId: string, limit = 50): ActivityDTO[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  const rows = ctx.db
    .select()
    .from(activity)
    .where(eq(activity.projectId, projectId))
    .orderBy(desc(activity.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200))
    .all();
  return activityDTOs(ctx.db, rows);
}

/** @deprecated use ProjectCreditDTO from @/contracts/domain */
export type ProjectCredit = ProjectCreditDTO;

/** The credits masthead: who did what, per role, across every version of the project. */
export function readProjectCredits(ctx: Ctx, actor: Actor | null, projectId: string): ProjectCreditDTO[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  const rows = ctx.db
    .select({ id: versions.id, designId: versions.designId, number: versions.number, credits: versions.credits })
    .from(versions)
    .innerJoin(designs, eq(designs.id, versions.designId))
    .where(eq(designs.projectId, projectId))
    .all();
  const approved = approvedVersionIds(
    ctx.db,
    rows.map((r) => r.id),
  );
  const byKey = new Map<string, { userId: string; role: ProjectRole; contributions: ProjectCreditDTO["contributions"] }>();
  for (const v of rows)
    for (const c of v.credits) {
      const key = `${c.userId}:${c.role}`;
      const entry = byKey.get(key) ?? { userId: c.userId, role: c.role, contributions: [] };
      entry.contributions.push({ versionId: v.id, designId: v.designId, number: v.number, contribution: c.contribution, approved: approved.has(v.id) });
      byKey.set(key, entry);
    }
  const people = loadUserSummaries(
    ctx.db,
    [...byKey.values()].map((e) => e.userId),
  );
  return [...byKey.values()]
    .filter((e) => people.has(e.userId))
    .map((e) => ({ user: people.get(e.userId)!, role: e.role, contributions: e.contributions.sort((a, b) => a.number - b.number) }))
    .sort((a, b) => b.contributions.length - a.contributions.length);
}

/** Invitations of a project (members with member.manage) — the team-formation view. */
export function readProjectInvitations(ctx: Ctx, actor: Actor | null, projectId: string): InvitationDTO[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  if (!projectCapabilities(subject, facts).includes("member.manage")) return [];
  return invitationDTOs(ctx.db, ctx.db.select().from(invitations).where(eq(invitations.projectId, projectId)).orderBy(desc(invitations.createdAt)).all());
}

export function readMyInvitations(ctx: Ctx, actor: Actor | null, status?: InvitationDTO["status"]): InvitationDTO[] {
  if (!actor) return [];
  const where = status ? and(eq(invitations.userId, actor.id), eq(invitations.status, status)) : eq(invitations.userId, actor.id);
  return invitationDTOs(ctx.db, ctx.db.select().from(invitations).where(where).orderBy(desc(invitations.createdAt)).all());
}

/** Sign-offs where the actor is a reviewer (the queue) or the requester. */
export function readMyReviews(
  ctx: Ctx,
  actor: Actor | null,
  opts: { as: "reviewer" | "requester"; status?: ReviewStatus[] },
): ReviewDTO[] {
  if (!actor) return [];
  const subject = loadSubject(ctx.db, actor);
  const mine =
    opts.as === "reviewer"
      ? sql`${reviews.id} IN (SELECT ${reviewReviewers.reviewId} FROM ${reviewReviewers} WHERE ${reviewReviewers.userId} = ${actor.id})`
      : eq(reviews.requestedById, actor.id);
  const rows = ctx.db
    .select()
    .from(reviews)
    .where(opts.status?.length ? and(mine, inArray(reviews.status, opts.status)) : mine)
    .orderBy(desc(reviews.createdAt))
    .all();
  // Re-check visibility (membership may have changed since the request).
  const facts = new Map(rows.map((r) => [r.projectId, loadProjectFacts(ctx.db, actor.id, r.projectId)]));
  return reviewDTOs(
    ctx.db,
    rows.filter((r) => {
      const f = facts.get(r.projectId);
      return !!f && canViewProject(subject, f);
    }),
  );
}


export type { AttentionDTO } from "@/contracts/domain";

/** Studio "Needs your attention" for the signed-in viewer (only projects they are still a member of). */
export function readAttention(ctx: Ctx, actor: Actor | null, limit = 20): AttentionDTO {
  const empty: AttentionDTO = { changesRequested: [], signOffQueue: [], openNotes: [], openFitNotes: [], invitations: [] };
  if (!actor) return empty;
  const projectIds = ctx.db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, actor.id))
    .all()
    .map((r) => r.projectId);
  const invites = readMyInvitations(ctx, actor, "pending").slice(0, limit);
  const queue = readMyReviews(ctx, actor, { as: "reviewer", status: ["open"] }).slice(0, limit);
  if (!projectIds.length) return { ...empty, invitations: invites, signOffQueue: queue };
  const designRows = ctx.db
    .select({ id: designs.id, createdById: designs.createdById })
    .from(designs)
    .where(inArray(designs.projectId, projectIds))
    .all();
  const versionRows = designRows.length
    ? ctx.db
        .select({ id: versions.id, designId: versions.designId, authorId: versions.authorId, credits: versions.credits })
        .from(versions)
        .where(inArray(versions.designId, designRows.map((d) => d.id)))
        .all()
    : [];
  const mineVersions = new Set(
    versionRows.filter((v) => v.authorId === actor.id || v.credits.some((c) => c.userId === actor.id)).map((v) => v.id),
  );
  const mineDesigns = new Set([
    ...designRows.filter((d) => d.createdById === actor.id).map((d) => d.id),
    ...versionRows.filter((v) => mineVersions.has(v.id)).map((v) => v.designId),
  ]);
  const changed = ctx.db
    .select()
    .from(reviews)
    .where(and(inArray(reviews.projectId, projectIds), eq(reviews.status, "changes_requested")))
    .orderBy(desc(reviews.decidedAt))
    .all()
    .filter((r) => mineVersions.has(r.versionId) || r.requestedById === actor.id)
    .slice(0, limit);
  const openRows = mineDesigns.size
    ? ctx.db
        .select()
        .from(notes)
        .where(and(inArray(notes.designId, [...mineDesigns]), isNull(notes.parentId), isNull(notes.resolvedAt)))
        .orderBy(desc(notes.createdAt))
        .all()
        .filter((n) => n.authorId !== actor.id)
    : [];
  const threads = noteThreads(ctx.db, [
    ...openRows,
    ...(openRows.length
      ? ctx.db.select().from(notes).where(inArray(notes.parentId, openRows.map((n) => n.id))).all()
      : []),
  ]).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return {
    changesRequested: reviewDTOs(ctx.db, changed),
    signOffQueue: queue,
    openNotes: threads.filter((n) => n.kind !== "fit").slice(0, limit),
    openFitNotes: threads.filter((n) => n.kind === "fit").slice(0, limit),
    invitations: invites,
  };
}

/**
 * Who the actor can ask for a review in this project: exactly the people requestReview accepts (eligibleReviewer).
 * Members whose role approves work come first, then the staff of the house that issued the project's brief.
 * null when the project is not visible (404); forbidden without review.request.
 */
export function readReviewerOptions(ctx: Ctx, actor: Actor, projectId: string): ReviewerOptionDTO[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, actor.id, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  if (!projectCapabilities(subject, facts).includes("review.request"))
    throw new AppError("forbidden", "your role cannot request a review here", { capability: "review.request" });
  const candidates = new Map<string, Omit<ReviewerOptionDTO, "user">>();
  for (const m of ctx.db.select().from(projectMembers).where(eq(projectMembers.projectId, projectId)).all())
    if (m.userId !== actor.id) candidates.set(m.userId, { via: "member", roles: m.roles, house: null });
  if (facts.briefBrandId) {
    const house = ctx.db.select({ id: brands.id, name: brands.name }).from(brands).where(eq(brands.id, facts.briefBrandId)).get() ?? null;
    for (const s of ctx.db.select({ userId: brandMembers.userId }).from(brandMembers).where(eq(brandMembers.brandId, facts.briefBrandId)).all())
      if (s.userId !== actor.id && !candidates.has(s.userId)) candidates.set(s.userId, { via: "house", roles: [], house });
  }
  // Bounded: a team plus one house's staff. The per-person check is the same function requestReview runs.
  const eligible = [...candidates].filter(([userId]) => eligibleReviewer(ctx, projectId, userId).ok);
  const users = loadUserSummaries(ctx.db, eligible.map(([userId]) => userId));
  return eligible
    .filter(([userId]) => users.has(userId))
    .map(([userId, o]) => ({ user: users.get(userId)!, ...o }))
    .sort((a, b) => (a.via === b.via ? a.user.name.localeCompare(b.user.name) : a.via === "member" ? -1 : 1));
}
