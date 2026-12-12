/** Reads for projects, activity, credits, invitations, studio queues. OWNER: atelier-platform. */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type {
  ActivityDTO,
  InvitationDTO,
  ProjectDetail,
  ProjectSummary,
  ReviewDTO,
  ReviewStatus,
  UserSummary,
} from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { canViewProject, loadProjectFacts, loadSubject, projectCapabilities, visibleProjectsCondition } from "../authz";
import type { Actor, Ctx } from "../context";
import { activity, designs, invitations, projectMembers, projects, reviewReviewers, reviews, versions } from "../db/schema";
import { reviewDTOs } from "../dto/collab";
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

