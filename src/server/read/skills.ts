/**
 * Proof of Skill reads: Folio, evidence, talent discovery, public approved pieces, people search.
 * Scores use ALL of a person's evidence; evidence from projects the viewer cannot see is returned redacted
 * (see dto/collab.ts). OWNER: atelier-platform.
 */
import { and, asc, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import type {
  EvidenceDTO,
  FolioDTO,
  ProjectSummary,
  PublicPieceDTO,
  TalentCardDTO,
  UserSummary,
} from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { SKILL_BANDS, type SkillBand, type SkillId } from "@/contracts/skills";
import { canViewProject, loadProjectFactsMany, loadSubject } from "../authz";
import type { Actor, Ctx } from "../context";
import {
  briefs,
  designs,
  evidence,
  notes,
  portfolioItems,
  projectMembers,
  projects,
  reviewDecisions,
  reviews,
  submissions,
  users,
  versions,
} from "../db/schema";
import { evidenceDTOs } from "../dto/collab";
import { loadBrandSummaries, loadUserSummaries, toUserSummary } from "../dto/people";
import { briefDTOs, portfolioDTOs, projectSummaries } from "../dto/projects";
import { versionSummaries } from "../dto/versions";
import { loadWeights, skillScoresFor } from "../services/evidence";

export function readFolio(ctx: Ctx, actor: Actor | null, handle: string): FolioDTO | null {
  const user = ctx.db.select().from(users).where(eq(users.handle, handle.toLowerCase())).get();
  if (!user) return null;
  const subject = loadSubject(ctx.db, actor);
  const now = ctx.now();
  const rows = ctx.db.select().from(evidence).where(eq(evidence.userId, user.id)).orderBy(desc(evidence.createdAt)).all();
  const evidenceList = evidenceDTOs(ctx.db, rows, subject, now);
  const skills = skillScoresFor(ctx.db, [user.id], now).get(user.id) ?? [];

  const items = ctx.db.select().from(portfolioItems).where(eq(portfolioItems.userId, user.id)).all();
  const evidenceIdsByVersion = new Map<string, string[]>();
  for (const e of rows) if (e.versionId) evidenceIdsByVersion.set(e.versionId, [...(evidenceIdsByVersion.get(e.versionId) ?? []), e.id]);
  const portfolio = portfolioDTOs(ctx.db, items, evidenceIdsByVersion);

  // Credits: projects the person is a member of that the viewer can see.
  const memberships = ctx.db.select().from(projectMembers).where(eq(projectMembers.userId, user.id)).all();
  const facts = loadProjectFactsMany(
    ctx.db,
    subject?.id ?? null,
    memberships.map((m) => m.projectId),
  );
  const visibleIds = memberships.map((m) => m.projectId).filter((id) => {
    const f = facts.get(id);
    return !!f && canViewProject(subject, f);
  });
  const summaries = new Map(
    (visibleIds.length ? projectSummaries(ctx.db, ctx.db.select().from(projects).where(inArray(projects.id, visibleIds)).all()) : []).map(
      (p) => [p.id, p],
    ),
  );
  const versionCounts = new Map<string, number>();
  if (visibleIds.length) {
    for (const v of ctx.db
      .select({ projectId: designs.projectId, authorId: versions.authorId, credits: versions.credits })
      .from(versions)
      .innerJoin(designs, eq(designs.id, versions.designId))
      .where(inArray(designs.projectId, visibleIds))
      .all()) {
      if (v.authorId === user.id || v.credits.some((c) => c.userId === user.id))
        versionCounts.set(v.projectId, (versionCounts.get(v.projectId) ?? 0) + 1);
    }
  }
  const credits = memberships
    .filter((m) => summaries.has(m.projectId))
    .map((m) => ({ project: summaries.get(m.projectId)! as ProjectSummary, roles: m.roles, versions: versionCounts.get(m.projectId) ?? 0 }))
    .sort((a, b) => (a.project.updatedAt < b.project.updatedAt ? 1 : -1));

  // Brief outcomes for visible team projects.
  const subRows = visibleIds.length
    ? ctx.db.select().from(submissions).where(inArray(submissions.projectId, visibleIds)).all().filter((s) => s.status !== "declined")
    : [];
  const briefRows = subRows.length ? ctx.db.select().from(briefs).where(inArray(briefs.id, subRows.map((s) => s.briefId))).all() : [];
  const briefMap = new Map(briefDTOs(ctx.db, briefRows).map((b) => [b.id, b]));
  const briefOutcomes = subRows
    .filter((s) => briefMap.has(s.briefId))
    .map((s) => ({ brief: briefMap.get(s.briefId)!, outcome: s.status as "submitted" | "shortlisted" | "selected" }));

  const versionsSaved = Number(
    ctx.db.select({ n: sql<number>`count(*)` }).from(versions).where(eq(versions.authorId, user.id)).get()?.n ?? 0,
  );
  const notesWritten = Number(ctx.db.select({ n: sql<number>`count(*)` }).from(notes).where(eq(notes.authorId, user.id)).get()?.n ?? 0);

  return {
    user: toUserSummary(user),
    bio: user.bio,
    disciplines: user.disciplines,
    links: user.links,
    skills,
    evidence: evidenceList,
    portfolio,
    credits,
    briefs: briefOutcomes,
    activity: { versionsSaved, notesWritten },
  };
}

export function readEvidence(ctx: Ctx, actor: Actor | null, evidenceId: string): EvidenceDTO | null {
  const row = ctx.db.select().from(evidence).where(eq(evidence.id, evidenceId)).get();
  if (!row) return null;
  return evidenceDTOs(ctx.db, [row], loadSubject(ctx.db, actor), ctx.now())[0];
}

export function readUserEvidence(ctx: Ctx, actor: Actor | null, userIds: string[]): Map<string, EvidenceDTO[]> {
  const out = new Map<string, EvidenceDTO[]>(userIds.map((id) => [id, []]));
  if (!userIds.length) return out;
  const rows = ctx.db.select().from(evidence).where(inArray(evidence.userId, userIds)).orderBy(desc(evidence.createdAt)).all();
  for (const dto of evidenceDTOs(ctx.db, rows, loadSubject(ctx.db, actor), ctx.now())) out.get(dto.user.id)?.push(dto);
  return out;
}

const bandRank = (b: SkillBand) => SKILL_BANDS.indexOf(b);

/** Talent discovery: people ranked by verified skills (never by activity). */
export function readTalent(
  ctx: Ctx,
  _actor: Actor | null,
  q: { role?: ProjectRole; skill?: SkillId; minBand?: SkillBand; q?: string; limit?: number } = {},
): TalentCardDTO[] {
  const conditions = [sql`${users.id} IN (SELECT DISTINCT ${evidence.userId} FROM ${evidence})`];
  if (q.q?.trim()) {
    const term = `%${q.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(like(users.name, term), like(users.handle, term), like(users.headline, term), like(users.location, term))!);
  }
  let people = ctx.db.select().from(users).where(and(...conditions)).all();
  if (q.role) {
    const withRole = new Set(
      ctx.db
        .selectDistinct({ userId: evidence.userId })
        .from(evidence)
        .where(eq(evidence.role, q.role))
        .all()
        .map((r) => r.userId),
    );
    people = people.filter((u) => u.primaryRole === q.role || withRole.has(u.id));
  }
  if (!people.length) return [];
  const now = ctx.now();
  const ids = people.map((u) => u.id);
  const scores = skillScoresFor(ctx.db, ids, now);
  const rows = ctx.db.select().from(evidence).where(inArray(evidence.userId, ids)).all();
  const weights = loadWeights(ctx.db, rows, now);
  const cards: TalentCardDTO[] = people.map((u) => {
    const mine = rows.filter((r) => r.userId === u.id && (weights.get(r.id) ?? 0) > 0);
    return {
      user: toUserSummary(u),
      skills: scores.get(u.id) ?? [],
      verifiedItems: mine.length,
      verifiedProjects: new Set(mine.map((r) => r.projectId).filter(Boolean)).size,
      latestEvidenceAt: mine.reduce<string | null>((acc, r) => (!acc || r.createdAt > acc ? r.createdAt : acc), null),
    };
  });
  const filtered = cards.filter((c) => {
    if (!c.verifiedItems) return false;
    if (!q.skill) return !q.minBand || c.skills.some((s) => bandRank(s.band) >= bandRank(q.minBand!));
    const s = c.skills.find((x) => x.skillId === q.skill);
    return !!s && (!q.minBand || bandRank(s.band) >= bandRank(q.minBand));
  });
  const key = (c: TalentCardDTO) =>
    q.skill ? (c.skills.find((s) => s.skillId === q.skill)?.score ?? 0) : c.skills.slice(0, 3).reduce((a, s) => a + s.score, 0);
  return filtered.sort((a, b) => key(b) - key(a) || b.verifiedProjects - a.verifiedProjects).slice(0, Math.min(q.limit ?? 40, 100));
}

/** Candidate window for public pieces (bounded queries; filters apply within the most recent candidates). */
const PIECE_CANDIDATES = 1000;

/** Approved work anyone may see: approved versions of public projects + published Folio pieces. */
export function readPublicPieces(
  ctx: Ctx,
  opts: { category?: string; brandId?: string; userId?: string; limit?: number } = {},
): PublicPieceDTO[] {
  const approved = ctx.db
    .select({ versionId: reviews.versionId })
    .from(reviews)
    .innerJoin(projects, eq(projects.id, reviews.projectId))
    .where(and(eq(reviews.status, "approved"), eq(projects.visibility, "public")))
    .orderBy(desc(reviews.decidedAt))
    .limit(PIECE_CANDIDATES)
    .all()
    .map((r) => r.versionId);
  const published = ctx.db
    .select({ versionId: portfolioItems.versionId, userId: portfolioItems.userId })
    .from(portfolioItems)
    .orderBy(desc(portfolioItems.createdAt))
    .limit(PIECE_CANDIDATES)
    .all();
  const versionIds = [...new Set([...approved, ...published.map((p) => p.versionId)])];
  if (!versionIds.length) return [];
  const rows = ctx.db
    .select({ v: versions, design: designs, project: projects })
    .from(versions)
    .innerJoin(designs, eq(designs.id, versions.designId))
    .innerJoin(projects, eq(projects.id, designs.projectId))
    .where(inArray(versions.id, versionIds))
    .all();
  const briefIds = [...new Set(rows.map((r) => r.project.briefId).filter((x): x is string => !!x))];
  const briefRows = new Map(
    briefIds.length
      ? ctx.db
          .select({ id: briefs.id, title: briefs.title, brandId: briefs.brandId })
          .from(briefs)
          .where(inArray(briefs.id, briefIds))
          .all()
          .map((b) => [b.id, b])
      : [],
  );
  const brandMap = loadBrandSummaries(
    ctx.db,
    [...briefRows.values()].map((b) => b.brandId),
  );
  let filtered = rows.filter((r) => {
    if (opts.category && r.design.category !== opts.category) return false;
    if (opts.brandId && (!r.project.briefId || briefRows.get(r.project.briefId)?.brandId !== opts.brandId)) return false;
    if (opts.userId) {
      const credited = r.v.authorId === opts.userId || r.v.credits.some((c) => c.userId === opts.userId);
      const owns = published.some((p) => p.versionId === r.v.id && p.userId === opts.userId);
      if (!credited && !owns) return false;
    }
    return true;
  });
  const decisions = new Map<string, { reviewerId: string; reviewerRole: ProjectRole; decidedAt: string }>();
  for (const d of ctx.db
    .select({ versionId: reviews.versionId, reviewerId: reviewDecisions.reviewerId, reviewerRole: reviewDecisions.reviewerRole, at: reviewDecisions.createdAt })
    .from(reviewDecisions)
    .innerJoin(reviews, eq(reviews.id, reviewDecisions.reviewId))
    .where(and(inArray(reviews.versionId, filtered.map((r) => r.v.id)), eq(reviewDecisions.decision, "approve")))
    .orderBy(asc(reviewDecisions.createdAt))
    .all()) {
    if (!decisions.has(d.versionId)) decisions.set(d.versionId, { reviewerId: d.reviewerId, reviewerRole: d.reviewerRole, decidedAt: d.at });
  }
  filtered = filtered
    .sort((a, b) => {
      const at = decisions.get(a.v.id)?.decidedAt ?? a.v.createdAt;
      const bt = decisions.get(b.v.id)?.decidedAt ?? b.v.createdAt;
      return at < bt ? 1 : -1;
    })
    .slice(0, Math.min(opts.limit ?? 48, 200));
  const summaries = new Map(versionSummaries(ctx.db, filtered.map((r) => r.v)).map((v) => [v.id, v]));
  const people = loadUserSummaries(ctx.db, [
    ...filtered.flatMap((r) => r.v.credits.map((c) => c.userId)),
    ...[...decisions.values()].map((d) => d.reviewerId),
  ]);
  return filtered.map((r) => {
    const brief = r.project.briefId ? briefRows.get(r.project.briefId) : undefined;
    const approval = decisions.get(r.v.id);
    return {
      design: { id: r.design.id, title: r.design.title, category: r.design.category },
      project: { id: r.project.id, title: r.project.title },
      brief: brief ? { id: brief.id, title: brief.title, brand: brandMap.get(brief.brandId)! } : null,
      version: summaries.get(r.v.id)!,
      credits: r.v.credits
        .filter((c) => people.has(c.userId))
        .map((c) => ({ user: people.get(c.userId)!, role: c.role, contribution: c.contribution })),
      approval: approval && people.has(approval.reviewerId)
        ? { reviewer: people.get(approval.reviewerId)!, reviewerRole: approval.reviewerRole, decidedAt: approval.decidedAt }
        : null,
      isSeed: r.project.isSeed,
    };
  });
}

export function readUserSearch(
  ctx: Ctx,
  actor: Actor | null,
  opts: { q?: string; role?: ProjectRole; limit?: number },
): UserSummary[] {
  if (!actor) return [];
  const conditions = [];
  if (opts.q?.trim()) {
    const term = `%${opts.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(like(users.name, term), like(users.handle, term))!);
  }
  if (opts.role) conditions.push(eq(users.primaryRole, opts.role));
  const rows = ctx.db
    .select()
    .from(users)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(users.name))
    .limit(Math.min(opts.limit ?? 20, 50))
    .all();
  return rows.map(toUserSummary);
}

export function readUserByHandle(ctx: Ctx, handle: string): UserSummary | null {
  const row = ctx.db.select().from(users).where(eq(users.handle, handle.toLowerCase())).get();
  return row ? toUserSummary(row) : null;
}

