/**
 * Folio publishing (with the IP rule) and mentor verification. OWNER: atelier-platform.
 *
 * IP rule (architecture §5): publishing needs the contributor's opt-in (this call) AND
 * - a private project can never be published from (its owner must make it public first);
 * - a brief project follows the brief's portfolio policy: "allowed", "after_decision" (once the house decided on
 *   the team's submission or closed the brief) or "not_allowed".
 * Publishing makes the version's state and previews readable by anyone (public blob refs).
 */
import { and, eq, max } from "drizzle-orm";
import type { PortfolioItemDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { SkillId } from "@/contracts/skills";
import { newId } from "@/lib/ids";
import { loadSubject, requireAnyCapability, requireProject } from "../authz";
import type { Actor, Ctx } from "../context";
import { writeTx } from "../db";
import { blobRefs, briefs, designs, evidence, portfolioItems, projectMembers, projects, submissions, versionPreviews, versions } from "../db/schema";
import { parseState } from "../dto/versions";
import { portfolioDTOs } from "../dto/projects";
import { AppError } from "../errors";
import { mentorOfVerifiedPartner, recordMentorEvidence } from "./evidence";
import { addBlobRef, lineage } from "./versions";

export function assertPortfolioAllowed(ctx: Ctx, projectId: string): void {
  const project = ctx.db.select().from(projects).where(eq(projects.id, projectId)).get();
  if (!project) throw new AppError("not_found", "project not found");
  if (project.visibility === "private")
    throw new AppError("portfolio_project_private", "work from a private project cannot be published");
  if (!project.briefId) return;
  const brief = ctx.db.select().from(briefs).where(eq(briefs.id, project.briefId)).get();
  if (!brief) return;
  if (brief.portfolioPolicy === "allowed") return;
  if (brief.portfolioPolicy === "not_allowed")
    throw new AppError("portfolio_not_allowed", "the brief's IP terms do not allow publishing", { policy: "not_allowed" });
  const sub = ctx.db
    .select({ status: submissions.status })
    .from(submissions)
    .where(and(eq(submissions.briefId, brief.id), eq(submissions.projectId, projectId)))
    .get();
  const decided = brief.status === "closed" || (sub && sub.status !== "submitted");
  if (!decided)
    throw new AppError("portfolio_not_allowed", "the brief allows publishing after the house's decision", {
      policy: "after_decision",
    });
}

export function publishPortfolioItem(
  ctx: Ctx,
  actor: Actor,
  input: { versionId: string; title: string; statement: string; order?: number },
): PortfolioItemDTO {
  const version = ctx.db.select().from(versions).where(eq(versions.id, input.versionId)).get();
  if (!version) throw new AppError("not_found", "version not found");
  const design = ctx.db.select().from(designs).where(eq(designs.id, version.designId)).get()!;
  requireProject(ctx.db, loadSubject(ctx.db, actor), design.projectId, "project.view");
  const credited = lineage(ctx.db, version.id).some(
    (v) => v.authorId === actor.id || v.credits.some((c) => c.userId === actor.id),
  );
  if (!credited) throw new AppError("not_credited", "you can only publish work you are credited on");
  assertPortfolioAllowed(ctx, design.projectId);
  if (
    ctx.db
      .select({ id: portfolioItems.id })
      .from(portfolioItems)
      .where(and(eq(portfolioItems.userId, actor.id), eq(portfolioItems.versionId, version.id)))
      .get()
  )
    throw new AppError("portfolio_exists", "already in your Folio");
  const at = ctx.now().toISOString();
  const id = newId("pfi");
  writeTx(ctx.db, (tx) => {
    const order =
      input.order ??
      (tx.select({ n: max(portfolioItems.order) }).from(portfolioItems).where(eq(portfolioItems.userId, actor.id)).get()?.n ?? -1) + 1;
    tx.insert(portfolioItems)
      .values({
        id,
        userId: actor.id,
        projectId: design.projectId,
        designId: design.id,
        versionId: version.id,
        title: input.title.trim(),
        statement: input.statement.trim(),
        order,
        createdAt: at,
        updatedAt: at,
      })
      .run();
    const state = parseState(version);
    const hashes = [state.base.blobHash, ...state.accessories.map((a) => a.blobHash)];
    for (const p of tx.select().from(versionPreviews).where(eq(versionPreviews.versionId, version.id)).all()) hashes.push(p.blobHash);
    for (const hash of new Set(hashes)) addBlobRef(tx, ctx, { hash, scope: "public", refType: "portfolio", refId: id });
    return null;
  });
  return portfolioItemDTO(ctx, actor.id, id);
}

function portfolioItemDTO(ctx: Ctx, userId: string, itemId: string): PortfolioItemDTO {
  const row = ctx.db.select().from(portfolioItems).where(eq(portfolioItems.id, itemId)).get()!;
  const ev = ctx.db
    .select({ id: evidence.id })
    .from(evidence)
    .where(and(eq(evidence.userId, userId), eq(evidence.versionId, row.versionId)))
    .all()
    .map((e) => e.id);
  return portfolioDTOs(ctx.db, [row], new Map([[row.versionId, ev]]))[0];
}

export function updatePortfolioItem(ctx: Ctx, actor: Actor, itemId: string, patch: { title?: string; statement?: string }): PortfolioItemDTO {
  const row = ctx.db.select().from(portfolioItems).where(eq(portfolioItems.id, itemId)).get();
  if (!row || row.userId !== actor.id) throw new AppError("not_found", "portfolio item not found");
  ctx.db
    .update(portfolioItems)
    .set({
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.statement !== undefined ? { statement: patch.statement.trim() } : {}),
      updatedAt: ctx.now().toISOString(),
    })
    .where(eq(portfolioItems.id, itemId))
    .run();
  return portfolioItemDTO(ctx, actor.id, itemId);
}

export function unpublishPortfolioItem(ctx: Ctx, actor: Actor, itemId: string): void {
  const row = ctx.db.select().from(portfolioItems).where(eq(portfolioItems.id, itemId)).get();
  if (!row || row.userId !== actor.id) throw new AppError("not_found", "portfolio item not found");
  writeTx(ctx.db, (tx) => {
    tx.delete(blobRefs).where(and(eq(blobRefs.refType, "portfolio"), eq(blobRefs.refId, itemId))).run();
    tx.delete(portfolioItems).where(eq(portfolioItems.id, itemId)).run();
    return null;
  });
}

export function reorderPortfolio(ctx: Ctx, actor: Actor, itemIds: string[]): void {
  const mine = new Set(
    ctx.db
      .select({ id: portfolioItems.id })
      .from(portfolioItems)
      .where(eq(portfolioItems.userId, actor.id))
      .all()
      .map((r) => r.id),
  );
  if (itemIds.some((id) => !mine.has(id))) throw new AppError("not_found", "portfolio item not found");
  const at = ctx.now().toISOString();
  writeTx(ctx.db, (tx) => {
    itemIds.forEach((id, order) => tx.update(portfolioItems).set({ order, updatedAt: at }).where(eq(portfolioItems.id, id)).run());
    return null;
  });
}

/* ------------------------------------------------------------------ */
/* Mentor verification                                                 */
/* ------------------------------------------------------------------ */

/**
 * A mentor verifies a learner's skills. Inside a project: the mentor needs `evidence.verify` there and the learner
 * must be a member. Outside projects: only mentors of a verified education partner may verify.
 */
export function verifySkills(
  ctx: Ctx,
  actor: Actor,
  input: { projectId: string | null; versionId?: string | null; userId: string; role?: ProjectRole; skills: SkillId[]; statement: string },
): { evidenceId: string } {
  if (input.userId === actor.id) throw new AppError("forbidden", "self-verification is not evidence");
  const subject = loadSubject(ctx.db, actor);
  let role: ProjectRole | undefined = input.role;
  let briefId: string | null = null;
  if (input.projectId) {
    const facts = requireProject(ctx.db, subject, input.projectId, "project.view");
    requireAnyCapability(subject, facts, ["evidence.verify"]);
    const member = ctx.db
      .select()
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, input.projectId), eq(projectMembers.userId, input.userId)))
      .get();
    if (!member) throw new AppError("member_invalid", "the learner must be a member of the project");
    role = role ?? member.roles[0];
    briefId = facts.briefId;
    if (input.versionId) {
      const v = ctx.db
        .select({ projectId: designs.projectId })
        .from(versions)
        .innerJoin(designs, eq(designs.id, versions.designId))
        .where(eq(versions.id, input.versionId))
        .get();
      if (!v || v.projectId !== input.projectId) throw new AppError("not_found", "version not found");
    }
  } else {
    if (!mentorOfVerifiedPartner(ctx.db, actor.id))
      throw new AppError("forbidden", "outside a project, only mentors of a verified education partner verify", {
        capability: "evidence.verify",
      });
  }
  if (!role) throw new AppError("invalid_input", "a role is required");
  const evidenceId = writeTx(ctx.db, (tx) =>
    recordMentorEvidence(tx, ctx, {
      mentorId: actor.id,
      learnerId: input.userId,
      projectId: input.projectId,
      briefId,
      versionId: input.versionId ?? null,
      role: role!,
      skills: input.skills,
      statement: input.statement.trim(),
    }),
  );
  return { evidenceId };
}
