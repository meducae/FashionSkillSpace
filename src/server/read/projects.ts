/** Reads for projects, activity, credits, invitations, studio queues. OWNER: atelier-platform. */
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type {
  ActivityDTO,
  InvitationDTO,
  NoteDTO,
  ProjectDetail,
  ProjectSummary,
  ReviewDTO,
  ReviewStatus,
  UserSummary,
} from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { canViewProject, loadProjectFacts, loadSubject, projectCapabilities, visibleProjectsCondition } from "../authz";
import type { Actor, Ctx } from "../context";
import { activity, designs, invitations, notes, projectMembers, projects, reviewReviewers, reviews, versions } from "../db/schema";
import { noteThreads, reviewDTOs } from "../dto/collab";
import { loadUserSummaries } from "../dto/people";
import { activityDTOs, invitationDTOs, projectDetail, projectSummaries } from "../dto/projects";
import { approvedVersionIds } from "../dto/versions";

export function readProjectDetail(ctx: Ctx, actor: Actor | null, projectId: string): ProjectDetail | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  const row = ctx.db.select().from(projects).where(eq(projects.id, projectId)).get()!;
  return projectDetail(ctx.db, row, subject, facts);
}

/** Projects the actor is a member of, most recently updated first. */
export function readMyProjects(ctx: Ctx, actor: Actor | null): ProjectSummary[] {
  if (!actor) return [];
  const rows = ctx.db
    .select()
    .from(projects)
    .where(sql`${projects.id} IN (SELECT ${projectMembers.projectId} FROM ${projectMembers} WHERE ${projectMembers.userId} = ${actor.id})`)
    .orderBy(desc(projects.updatedAt))
    .all();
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

export interface ProjectCredit {
  user: UserSummary;
  role: ProjectRole;
  contributions: { versionId: string; designId: string; number: number; contribution: string; approved: boolean }[];
}

/** The credits masthead: who did what, per role, across every version of the project. */
export function readProjectCredits(ctx: Ctx, actor: Actor | null, projectId: string): ProjectCredit[] | null {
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
  const byKey = new Map<string, { userId: string; role: ProjectRole; contributions: ProjectCredit["contributions"] }>();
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


export interface AttentionDTO {
  /** Sign-offs that asked for changes on work the viewer authored, is credited on, or requested. */
  changesRequested: ReviewDTO[];
  /** Open sign-offs waiting for the viewer's decision. */
  signOffQueue: ReviewDTO[];
  /** Unresolved notes by others (incl. AI notes) on pieces the viewer works on. */
  openNotes: NoteDTO[];
  /** Unresolved fit notes on pieces the viewer works on. */
  openFitNotes: NoteDTO[];
  invitations: InvitationDTO[];
}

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
