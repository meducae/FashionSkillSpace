/** Reads for briefs, teams, submissions, houses and shortlists. OWNER: atelier-platform. */
import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import type { BrandDetailDTO, BrandListItem, BriefDTO, BriefStatus, ProjectSummary, ShortlistEntryDTO, SubmissionDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { canViewBrief, canViewProject, loadProjectFactsMany, loadSubject } from "../authz";
import type { Actor, Ctx } from "../context";
import { brands, briefs, projects } from "../db/schema";
import { toBrandDetail, toBrandSummary } from "../dto/people";
import { briefDTOs, projectSummaries } from "../dto/projects";
import { shortlistFor, submissionsForBrief } from "../services/briefs";

export function readBriefs(
  ctx: Ctx,
  actor: Actor | null,
  opts: { status?: BriefStatus[]; brandIds?: string[]; role?: ProjectRole; limit?: number } = {},
): BriefDTO[] {
  const subject = loadSubject(ctx.db, actor);
  const statuses = opts.status?.length ? opts.status : (["open", "reviewing", "closed"] as BriefStatus[]);
  // Drafts only for members of their house.
  const draftVisible = subject?.brandIds.length ? inArray(briefs.brandId, [...subject.brandIds]) : sql`0`;
  const statusCondition = statuses.includes("draft")
    ? or(and(inArray(briefs.status, statuses.filter((s) => s !== "draft")), ne(briefs.status, "draft")), and(eq(briefs.status, "draft"), draftVisible))
    : inArray(briefs.status, statuses);
  const conditions = [statusCondition!];
  if (opts.brandIds?.length) conditions.push(inArray(briefs.brandId, opts.brandIds));
  let rows = ctx.db
    .select()
    .from(briefs)
    .where(and(...conditions))
    .orderBy(desc(briefs.createdAt))
    .all()
    .filter((b) => canViewBrief(subject, b));
  if (opts.role) rows = rows.filter((b) => b.requiredRoles.some((r) => r.role === opts.role));
  return briefDTOs(ctx.db, rows.slice(0, Math.min(opts.limit ?? 100, 200)));
}

export function readBrief(ctx: Ctx, actor: Actor | null, briefId: string): BriefDTO | null {
  const row = ctx.db.select().from(briefs).where(eq(briefs.id, briefId)).get();
  if (!row || !canViewBrief(loadSubject(ctx.db, actor), row)) return null;
  return briefDTOs(ctx.db, [row])[0];
}

/** Teams working on a brief that the actor may see, plus how many others exist (no details leak). */
export function readBriefTeams(ctx: Ctx, actor: Actor | null, briefId: string): { projects: ProjectSummary[]; hiddenCount: number } | null {
  const brief = ctx.db.select().from(briefs).where(eq(briefs.id, briefId)).get();
  const subject = loadSubject(ctx.db, actor);
  if (!brief || !canViewBrief(subject, brief)) return null;
  const rows = ctx.db.select().from(projects).where(eq(projects.briefId, briefId)).orderBy(desc(projects.updatedAt)).all();
  const facts = loadProjectFactsMany(
    ctx.db,
    subject?.id ?? null,
    rows.map((r) => r.id),
  );
  const visible = rows.filter((r) => {
    const f = facts.get(r.id);
    return !!f && canViewProject(subject, f);
  });
  return { projects: projectSummaries(ctx.db, visible), hiddenCount: rows.length - visible.length };
}

export function readSubmissions(ctx: Ctx, actor: Actor | null, briefId: string): SubmissionDTO[] | null {
  try {
    return submissionsForBrief(ctx, actor, briefId);
  } catch {
    return null;
  }
}

export function readShortlist(ctx: Ctx, actor: Actor | null, briefId: string): ShortlistEntryDTO[] {
  if (!actor) return [];
  try {
    return shortlistFor(ctx, actor, briefId);
  } catch {
    return [];
  }
}

export type { BrandListItem } from "@/contracts/domain";

export function readBrands(ctx: Ctx): BrandListItem[] {
  const rows = ctx.db.select().from(brands).orderBy(brands.name).all();
  const open = new Map(
    ctx.db
      .select({ brandId: briefs.brandId, n: sql<number>`count(*)` })
      .from(briefs)
      .where(eq(briefs.status, "open"))
      .groupBy(briefs.brandId)
      .all()
      .map((r) => [r.brandId, Number(r.n)]),
  );
  return rows.map((b) => ({ ...toBrandSummary(b), kind: b.kind, openBriefs: open.get(b.id) ?? 0 }));
}

/** Always fills `kind` (optional in the contract only for older fixtures). */
export function readBrandBySlug(ctx: Ctx, slug: string): (BrandDetailDTO & { kind: "house" | "education" }) | null {
  const row = ctx.db.select().from(brands).where(eq(brands.slug, slug)).get();
  return row ? { ...toBrandDetail(ctx.db, row), kind: row.kind } : null;
}

/** Briefs of the houses the actor belongs to, drafts included (Studio). */
export function readMyHouseBriefs(ctx: Ctx, actor: Actor | null): BriefDTO[] {
  const subject = loadSubject(ctx.db, actor);
  if (!subject?.brandIds.length) return [];
  return briefDTOs(
    ctx.db,
    ctx.db.select().from(briefs).where(inArray(briefs.brandId, [...subject.brandIds])).orderBy(desc(briefs.updatedAt)).all(),
  );
}

