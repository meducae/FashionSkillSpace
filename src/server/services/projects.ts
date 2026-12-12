/**
 * Projects, membership, invitations, plan tasks, profiles. OWNER: atelier-platform.
 */
import { and, eq } from "drizzle-orm";
import type { ProjectPlan } from "@/contracts/ai";
import type { InvitationDTO, ProjectVisibility, Viewer } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { UpdateProfileInput } from "@/contracts/api";
import { newId } from "@/lib/ids";
import { canViewBrief, loadSubject, projectCapabilities, requireProject } from "../authz";
import type { Actor, Ctx } from "../context";
import { writeTx, type Db } from "../db";
import { blobRefs, brandMembers, brands, briefs, invitations, milestones, portfolioItems, projectMembers, projects, tasks, users } from "../db/schema";
import { toViewer } from "../dto/people";
import { invitationDTOs } from "../dto/projects";
import { AppError } from "../errors";
import { recordActivity } from "./activity";

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

/**
 * Roles that carry outside authority are not self-assignable (security review F3): `brand_rep` needs membership of
 * a house, `mentor` membership of an education partner. Everyone else picks their roles freely.
 */
export function assertRolesAllowed(db: Db, userId: string, roles: readonly ProjectRole[]): void {
  const needs = roles.filter((r) => r === "brand_rep" || r === "mentor");
  if (!needs.length) return;
  const kinds = new Set(
    db
      .select({ kind: brands.kind })
      .from(brandMembers)
      .innerJoin(brands, eq(brands.id, brandMembers.brandId))
      .where(eq(brandMembers.userId, userId))
      .all()
      .map((r) => r.kind),
  );
  for (const role of needs) {
    if (role === "brand_rep" && !kinds.has("house"))
      throw new AppError("role_restricted", "the house representative role is for members of a house", { role });
    if (role === "mentor" && !kinds.has("education"))
      throw new AppError("role_restricted", "the mentor role is for members of an education partner", { role });
  }
}

/** Turn an approved plan into milestones and tasks (task keys → ids, dependencies resolved). */
export function instantiatePlan(
  tx: Db,
  ctx: Ctx,
  projectId: string,
  plan: ProjectPlan,
  startsAt: Date,
  sourceAiRunId: string | null,
): { milestoneIds: Map<string, string>; taskIds: Map<string, string> } {
  const at = ctx.now().toISOString();
  const milestoneIds = new Map<string, string>();
  plan.milestones.forEach((m, order) => {
    const id = newId("mil");
    milestoneIds.set(m.key, id);
    tx.insert(milestones)
      .values({
        id,
        projectId,
        title: m.title,
        dueAt: new Date(startsAt.getTime() + m.dueInDays * 86_400_000).toISOString(),
        order,
        createdAt: at,
      })
      .run();
  });
  const taskIds = new Map(plan.tasks.map((t) => [t.key, newId("tsk")]));
  plan.tasks.forEach((t, order) => {
    tx.insert(tasks)
      .values({
        id: taskIds.get(t.key)!,
        projectId,
        milestoneId: milestoneIds.get(t.milestoneKey) ?? null,
        title: t.title,
        description: t.description,
        role: t.role,
        assigneeId: null,
        status: "todo",
        dependsOn: t.dependsOn.map((k) => taskIds.get(k)).filter((x): x is string => !!x),
        sourceAiRunId,
        order,
        createdAt: at,
        updatedAt: at,
      })
      .run();
  });
  return { milestoneIds, taskIds };
}

export interface CreateProjectArgs {
  title: string;
  description: string;
  visibility: ProjectVisibility;
  briefId: string | null;
  myRoles: ProjectRole[];
}

export function createProject(
  ctx: Ctx,
  actor: Actor,
  args: CreateProjectArgs,
  opts: { id?: string; planStartsAt?: Date } = {},
): { projectId: string; taskIds: Map<string, string> } {
  const subject = loadSubject(ctx.db, actor);
  let brief: typeof briefs.$inferSelect | undefined;
  if (args.briefId) {
    brief = ctx.db.select().from(briefs).where(eq(briefs.id, args.briefId)).get();
    if (!brief || !canViewBrief(subject, brief)) throw new AppError("not_found", "brief not found");
    if (brief.status !== "open") throw new AppError("brief_closed", "this brief is not accepting teams");
  }
  if (args.visibility === "brief" && !brief) throw new AppError("invalid_input", "'brief' visibility needs a brief");
  assertRolesAllowed(ctx.db, actor.id, args.myRoles);
  const at = ctx.now().toISOString();
  const projectId = opts.id ?? newId("prj");
  const taskIds = writeTx(ctx.db, (tx) => {
    tx.insert(projects)
      .values({
        id: projectId,
        title: args.title.trim(),
        description: args.description.trim(),
        visibility: args.visibility,
        status: "active",
        briefId: brief?.id ?? null,
        ownerId: actor.id,
        coverUrl: null,
        isSeed: !!ctx.seed,
        createdAt: at,
        updatedAt: at,
      })
      .run();
    tx.insert(projectMembers).values({ projectId, userId: actor.id, roles: [...new Set(args.myRoles)], joinedAt: at }).run();
    const plan = brief?.plan ? instantiatePlan(tx, ctx, projectId, brief.plan, opts.planStartsAt ?? ctx.now(), brief.aiPlanRunId) : null;
    recordActivity(tx, ctx, { projectId, actorId: actor.id, verb: "project.created", objectId: projectId, summary: args.title.trim() });
    return plan?.taskIds ?? new Map<string, string>();
  });
  return { projectId, taskIds };
}

export function updateProject(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  patch: { title?: string; description?: string; visibility?: ProjectVisibility; status?: "active" | "archived"; coverUrl?: string | null },
): void {
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, projectId, "project.manage");
  if (patch.visibility === "brief" && !facts.briefId) throw new AppError("invalid_input", "'brief' visibility needs a brief");
  const at = ctx.now().toISOString();
  // Making a project private withdraws its pieces from every Folio (security review F5): nothing stays public.
  if (patch.visibility === "private" && facts.visibility !== "private") {
    writeTx(ctx.db, (tx) => {
      const items = tx.select({ id: portfolioItems.id }).from(portfolioItems).where(eq(portfolioItems.projectId, projectId)).all();
      for (const item of items) {
        tx.delete(blobRefs).where(and(eq(blobRefs.refType, "portfolio"), eq(blobRefs.refId, item.id))).run();
        tx.delete(portfolioItems).where(eq(portfolioItems.id, item.id)).run();
      }
      return null;
    });
  }
  ctx.db
    .update(projects)
    .set({
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
      ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.coverUrl !== undefined ? { coverUrl: patch.coverUrl } : {}),
      updatedAt: at,
    })
    .where(eq(projects.id, projectId))
    .run();
}

/* ------------------------------------------------------------------ */
/* Members & invitations                                               */
/* ------------------------------------------------------------------ */

export function inviteToProject(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  input: { userId: string; roles: ProjectRole[]; message: string },
): InvitationDTO {
  const subject = loadSubject(ctx.db, actor);
  requireProject(ctx.db, subject, projectId, "member.manage");
  const invitee = ctx.db.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).get();
  if (!invitee) throw new AppError("not_found", "person not found");
  assertRolesAllowed(ctx.db, input.userId, input.roles);
  if (
    ctx.db
      .select({ userId: projectMembers.userId })
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, input.userId)))
      .get()
  )
    throw new AppError("member_exists", "already a member");
  const pending = ctx.db
    .select({ id: invitations.id })
    .from(invitations)
    .where(and(eq(invitations.projectId, projectId), eq(invitations.userId, input.userId), eq(invitations.status, "pending")))
    .get();
  if (pending) throw new AppError("member_exists", "an invitation is already pending");
  const row = {
    id: newId("inv"),
    kind: "project" as const,
    projectId,
    briefId: null,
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

export function respondToInvitation(
  ctx: Ctx,
  actor: Actor,
  invitationId: string,
  response: "accepted" | "declined" | "withdrawn",
): InvitationDTO {
  const inv = ctx.db.select().from(invitations).where(eq(invitations.id, invitationId)).get();
  if (!inv) throw new AppError("not_found", "invitation not found");
  const subject = loadSubject(ctx.db, actor);
  const isInvitee = inv.userId === actor.id;
  let canWithdraw = inv.invitedById === actor.id;
  if (!canWithdraw && inv.projectId) {
    try {
      requireProject(ctx.db, subject, inv.projectId, "member.manage");
      canWithdraw = true;
    } catch {
      canWithdraw = false;
    }
  }
  if (response === "withdrawn" ? !canWithdraw : !isInvitee) throw new AppError("not_found", "invitation not found");
  if (inv.status !== "pending") throw new AppError("invitation_closed", "this invitation is no longer pending", { status: inv.status });
  if (response === "accepted" && inv.kind === "project" && inv.projectId) {
    // Freshness (security review F11): the project is still open and the inviter can still invite.
    const project = ctx.db.select({ status: projects.status }).from(projects).where(eq(projects.id, inv.projectId)).get();
    let inviterCanInvite = false;
    try {
      requireProject(ctx.db, loadSubject(ctx.db, { id: inv.invitedById }), inv.projectId, "member.manage");
      inviterCanInvite = true;
    } catch {
      inviterCanInvite = false;
    }
    if (!project || project.status === "archived" || !inviterCanInvite)
      throw new AppError("invitation_closed", "this invitation is no longer valid");
    assertRolesAllowed(ctx.db, actor.id, inv.roles);
  }
  const at = ctx.now().toISOString();
  writeTx(ctx.db, (tx) => {
    tx.update(invitations).set({ status: response, respondedAt: at }).where(eq(invitations.id, inv.id)).run();
    if (response === "accepted" && inv.kind === "project" && inv.projectId) {
      const existing = tx
        .select()
        .from(projectMembers)
        .where(and(eq(projectMembers.projectId, inv.projectId), eq(projectMembers.userId, actor.id)))
        .get();
      if (existing) {
        tx.update(projectMembers)
          .set({ roles: [...new Set([...existing.roles, ...inv.roles])] })
          .where(and(eq(projectMembers.projectId, inv.projectId), eq(projectMembers.userId, actor.id)))
          .run();
      } else {
        tx.insert(projectMembers).values({ projectId: inv.projectId, userId: actor.id, roles: inv.roles, joinedAt: at }).run();
        recordActivity(tx, ctx, { projectId: inv.projectId, actorId: actor.id, verb: "member.joined", objectId: actor.id, data: { roles: inv.roles.join(",") } });
      }
    }
    return null;
  });
  return invitationDTOs(ctx.db, [ctx.db.select().from(invitations).where(eq(invitations.id, inv.id)).get()!])[0];
}

export function updateMemberRoles(ctx: Ctx, actor: Actor, projectId: string, userId: string, roles: ProjectRole[]): void {
  const facts = requireProject(ctx.db, loadSubject(ctx.db, actor), projectId, "member.manage");
  // Role changes are the owner's call (security review F15): roles grant sign-off power.
  if (facts.ownerId !== actor.id) throw new AppError("forbidden", "only the project owner changes roles", { capability: "member.manage" });
  assertRolesAllowed(ctx.db, userId, roles);
  const member = ctx.db
    .select()
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
    .get();
  if (!member) throw new AppError("not_found", "member not found");
  if (!roles.length) throw new AppError("member_invalid", "a member needs at least one role");
  ctx.db
    .update(projectMembers)
    .set({ roles: [...new Set(roles)] })
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
    .run();
}

export function removeMember(ctx: Ctx, actor: Actor, projectId: string, userId: string): void {
  const subject = loadSubject(ctx.db, actor);
  const facts =
    userId === actor.id
      ? requireProject(ctx.db, subject, projectId, "project.view")
      : requireProject(ctx.db, subject, projectId, "member.manage");
  if (userId === facts.ownerId) throw new AppError("owner_required", "the owner cannot leave or be removed");
  const res = ctx.db
    .delete(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
    .run();
  if (!res.changes) throw new AppError("not_found", "member not found");
}

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export function updateTask(
  ctx: Ctx,
  actor: Actor,
  taskId: string,
  patch: { status?: "todo" | "doing" | "review" | "done"; assigneeId?: string | null },
): void {
  const task = ctx.db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) throw new AppError("not_found", "task not found");
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, task.projectId, "project.view");
  const caps = projectCapabilities(subject, facts);
  const isMember = facts.memberRoles !== null;
  const manages = caps.includes("project.manage") || caps.includes("member.manage");
  if (!isMember) throw new AppError("forbidden", "members only", { capability: "project.view" });
  if (facts.status === "archived") throw new AppError("forbidden", "the project is archived", { capability: "project.manage" });
  if (patch.assigneeId !== undefined && !manages && patch.assigneeId !== actor.id && patch.assigneeId !== null)
    throw new AppError("forbidden", "only managers assign others", { capability: "member.manage" });
  if (patch.status !== undefined && !manages && task.assigneeId && task.assigneeId !== actor.id)
    throw new AppError("forbidden", "only the assignee or a manager updates this task", { capability: "member.manage" });
  if (patch.assigneeId) {
    const m = ctx.db
      .select({ userId: projectMembers.userId })
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, task.projectId), eq(projectMembers.userId, patch.assigneeId)))
      .get();
    if (!m) throw new AppError("member_invalid", "assignee must be a member");
  }
  ctx.db
    .update(tasks)
    .set({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.assigneeId !== undefined ? { assigneeId: patch.assigneeId } : {}),
      updatedAt: ctx.now().toISOString(),
    })
    .where(eq(tasks.id, taskId))
    .run();
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export function updateProfile(ctx: Ctx, actor: Actor, patch: UpdateProfileInput): Viewer {
  ctx.db
    .update(users)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.headline !== undefined ? { headline: patch.headline || null } : {}),
      ...(patch.location !== undefined ? { location: patch.location || null } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio || null } : {}),
      ...(patch.disciplines !== undefined ? { disciplines: patch.disciplines } : {}),
      ...(patch.links !== undefined ? { links: patch.links } : {}),
      ...(patch.locale !== undefined ? { locale: patch.locale } : {}),
      ...(patch.primaryRole !== undefined ? { primaryRole: patch.primaryRole } : {}),
    })
    .where(eq(users.id, actor.id))
    .run();
  return toViewer(ctx.db, ctx.db.select().from(users).where(eq(users.id, actor.id)).get()!);
}

export function invitationsForUser(ctx: Ctx, actor: Actor, status?: InvitationDTO["status"]): InvitationDTO[] {
  const rows = ctx.db
    .select()
    .from(invitations)
    .where(status ? and(eq(invitations.userId, actor.id), eq(invitations.status, status)) : eq(invitations.userId, actor.id))
    .all()
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return invitationDTOs(ctx.db, rows);
}

