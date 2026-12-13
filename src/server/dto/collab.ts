/** Mappers for notes, sign-off reviews and evidence. OWNER: atelier-platform. */
import { and, eq, inArray } from "drizzle-orm";
import type {
  BrandSummary,
  EvidenceDTO,
  NoteDTO,
  ReviewDecisionDTO,
  ReviewDTO,
  VersionSummary,
} from "@/contracts/domain";
import { canViewProject, type Subject, loadProjectFactsMany } from "../authz";
import type { Db } from "../db";
import {
  brandMembers,
  brands as brandsTable,
  briefs,
  evidence,
  notes,
  portfolioItems,
  projects,
  reviewDecisions,
  reviewReviewers,
  reviews,
  versions,
} from "../db/schema";
import { loadWeightBreakdowns } from "../services/evidence";
import { deriveTier } from "../services/scoring";
import { loadBrandSummaries, loadUserSummaries, mustUser, toBrandSummary } from "./people";
import { versionSummaries } from "./versions";

export type NoteRow = typeof notes.$inferSelect;
export type ReviewRow = typeof reviews.$inferSelect;
export type EvidenceRow = typeof evidence.$inferSelect;

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

/** Threads: top-level notes (by pin number) with their replies (oldest first). */
export function noteThreads(db: Db, rows: NoteRow[]): NoteDTO[] {
  const people = loadUserSummaries(
    db,
    rows.flatMap((n) => [n.authorId, n.resolvedById]),
  );
  const toDTO = (n: NoteRow): NoteDTO => ({
    id: n.id,
    projectId: n.projectId,
    designId: n.designId,
    versionId: n.versionId,
    reviewId: n.reviewId,
    kind: n.kind,
    author: n.authorId ? (people.get(n.authorId) ?? null) : null,
    aiRunId: n.aiRunId,
    body: n.body,
    anchor: n.anchor ?? null,
    number: n.number,
    parentId: n.parentId,
    needsRepin: n.needsRepin,
    resolvedAt: n.resolvedAt,
    resolvedBy: n.resolvedById ? (people.get(n.resolvedById) ?? null) : null,
    createdAt: n.createdAt,
    replies: [],
  });
  const top = rows.filter((n) => !n.parentId).map(toDTO);
  const byId = new Map(top.map((n) => [n.id, n]));
  for (const r of rows
    .filter((n) => n.parentId)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))) {
    byId.get(r.parentId!)?.replies.push(toDTO(r));
  }
  return top.sort((a, b) => a.number - b.number);
}

export function noteDTO(db: Db, row: NoteRow): NoteDTO {
  if (row.parentId) {
    const [single] = noteThreads(db, [{ ...row, parentId: null }]);
    return { ...single, parentId: row.parentId };
  }
  const replies = db.select().from(notes).where(eq(notes.parentId, row.id)).all();
  return noteThreads(db, [row, ...replies])[0];
}

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

export function reviewDTOs(db: Db, rows: ReviewRow[]): ReviewDTO[] {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const reviewerRows = db.select().from(reviewReviewers).where(inArray(reviewReviewers.reviewId, ids)).all();
  const decisionRows = db.select().from(reviewDecisions).where(inArray(reviewDecisions.reviewId, ids)).all();
  const versionIds = [...new Set(rows.flatMap((r) => [r.versionId, r.baseVersionId]).filter((x): x is string => !!x))];
  const versionMap = new Map<string, VersionSummary>(
    versionSummaries(db, db.select().from(versions).where(inArray(versions.id, versionIds)).all()).map((v) => [v.id, v]),
  );
  const people = loadUserSummaries(db, [
    ...rows.map((r) => r.requestedById),
    ...reviewerRows.map((r) => r.userId),
    ...decisionRows.map((d) => d.reviewerId),
  ]);
  return rows.map((r) => {
    const decisions: ReviewDecisionDTO[] = decisionRows
      .filter((d) => d.reviewId === r.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
      .map((d) => ({
        id: d.id,
        reviewer: mustUser(people, d.reviewerId),
        reviewerRole: d.reviewerRole,
        decision: d.decision,
        criteriaScores: d.criteriaScores,
        summary: d.summary,
        createdAt: d.createdAt,
      }));
    return {
      id: r.id,
      projectId: r.projectId,
      designId: r.designId,
      version: versionMap.get(r.versionId)!,
      baseVersion: r.baseVersionId ? (versionMap.get(r.baseVersionId) ?? null) : null,
      title: r.title,
      message: r.message,
      status: r.status,
      requestedBy: mustUser(people, r.requestedById),
      reviewers: reviewerRows.filter((x) => x.reviewId === r.id).map((x) => mustUser(people, x.userId)),
      criteria: r.criteria,
      decisions,
      createdAt: r.createdAt,
      decidedAt: r.decidedAt,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Evidence (with privacy redaction)                                   */
/* ------------------------------------------------------------------ */

/**
 * Evidence the subject cannot trace to a visible project is returned redacted (`redacted: true`): the project,
 * version (state, previews) and contribution statement are hidden; the proof stays — who verified it (verifier,
 * role), kind, skills, criteria and scores, date, weight, and the brief when the brief itself is public.
 * Owners always see their own evidence in full; evidence whose version the owner published to their Folio is
 * public (decision D-platform-4, product walkthrough rule).
 */
export function evidenceDTOs(db: Db, rows: EvidenceRow[], subject: Subject | null, now: Date): EvidenceDTO[] {
  if (!rows.length) return [];
  const projectIds = [...new Set(rows.map((r) => r.projectId).filter((x): x is string => !!x))];
  const facts = loadProjectFactsMany(db, subject?.id ?? null, projectIds);
  const projectRows = new Map(
    projectIds.length
      ? db
          .select({ id: projects.id, title: projects.title, visibility: projects.visibility })
          .from(projects)
          .where(inArray(projects.id, projectIds))
          .all()
          .map((p) => [p.id, p])
      : [],
  );
  const published = new Set(
    db
      .select({ userId: portfolioItems.userId, versionId: portfolioItems.versionId })
      .from(portfolioItems)
      .where(
        inArray(
          portfolioItems.userId,
          [...new Set(rows.map((r) => r.userId))],
        ),
      )
      .all()
      .map((p) => `${p.userId}:${p.versionId}`),
  );
  const visible = (r: EvidenceRow) => {
    if (!r.projectId) return true;
    if (subject && subject.id === r.userId) return true;
    if (r.versionId && published.has(`${r.userId}:${r.versionId}`)) return true;
    const f = facts.get(r.projectId);
    return !!f && canViewProject(subject, f);
  };
  const breakdowns = loadWeightBreakdowns(db, rows, now);
  const shown = rows.map((r) => ({ row: r, open: visible(r) }));
  const briefIds = shown.filter((s) => s.row.briefId).map((s) => s.row.briefId!);
  const briefRows = new Map(
    briefIds.length
      ? db
          .select({ id: briefs.id, title: briefs.title, brandId: briefs.brandId, status: briefs.status })
          .from(briefs)
          .where(inArray(briefs.id, briefIds))
          .all()
          .map((b) => [b.id, b])
      : [],
  );
  const brands = loadBrandSummaries(
    db,
    [...briefRows.values()].map((b) => b.brandId),
  );
  const versionIds = shown.filter((s) => s.open && s.row.versionId).map((s) => s.row.versionId!);
  const versionMap = new Map(
    versionIds.length
      ? versionSummaries(db, db.select().from(versions).where(inArray(versions.id, versionIds)).all()).map((v) => [
          v.id,
          v,
        ])
      : [],
  );
  const people = loadUserSummaries(db, [...rows.map((r) => r.userId), ...rows.map((r) => r.verifierId)]);
  // The institution each verifier acted for (D-012 credibility tier): the brief's house, or a mentor's school.
  const verifierIds = [...new Set(rows.map((r) => r.verifierId).filter((x): x is string => !!x))];
  const orgsByVerifier = new Map<string, (BrandSummary & { kind: "house" | "education"; verified: boolean })[]>();
  if (verifierIds.length)
    for (const m of db
      .select({ userId: brandMembers.userId, brand: brandsTable })
      .from(brandMembers)
      .innerJoin(brandsTable, eq(brandsTable.id, brandMembers.brandId))
      .where(inArray(brandMembers.userId, verifierIds))
      .all())
      orgsByVerifier.set(m.userId, [
        ...(orgsByVerifier.get(m.userId) ?? []),
        { ...toBrandSummary(m.brand), kind: m.brand.kind, verified: m.brand.verified },
      ]);
  const verifierOrg = (r: EvidenceRow): (BrandSummary & { kind: "house" | "education" }) | null => {
    if (!r.verifierId) return null;
    const orgs = orgsByVerifier.get(r.verifierId) ?? [];
    const briefBrandId = r.briefId ? briefRows.get(r.briefId)?.brandId : undefined;
    const pick =
      (briefBrandId ? orgs.find((o) => o.id === briefBrandId) : undefined) ??
      (r.kind === "mentor_verification" ? (orgs.find((o) => o.kind === "education" && o.verified) ?? orgs.find((o) => o.kind === "education")) : undefined);
    if (!pick) return null;
    const { verified: _verified, ...org } = pick;
    void _verified;
    return org;
  };
  return shown.map(({ row: r, open }) => {
    const project = open && r.projectId ? projectRows.get(r.projectId) : undefined;
    const briefRow = r.briefId ? briefRows.get(r.briefId) : undefined;
    // A published brief is a public page; a draft brief is not.
    const brief = briefRow && (open || briefRow.status !== "draft") ? briefRow : undefined;
    return {
      id: r.id,
      user: mustUser(people, r.userId),
      kind: r.kind,
      role: r.role,
      skills: r.skills,
      project: project ? { id: project.id, title: project.title, visibility: project.visibility } : null,
      brief: brief ? { id: brief.id, title: brief.title, brand: brands.get(brief.brandId)! } : null,
      version: open && r.versionId ? (versionMap.get(r.versionId) ?? null) : null,
      verifier: r.verifierId ? (people.get(r.verifierId) ?? null) : null,
      verifierRole: r.verifierRole,
      verifierOrg: verifierOrg(r),
      statement: open ? r.statement : "",
      criteriaScores: r.criteriaScores,
      weight: breakdowns.get(r.id)?.weight ?? 0,
      weightFactors: (() => {
        const b = breakdowns.get(r.id);
        return {
          tier: r.credibilityTier ?? deriveTier(r.kind, r.credibility),
          credibility: b?.credibility ?? r.credibility,
          outcome: b?.outcome ?? r.outcome,
          scope: b?.scope ?? r.scope,
          recency: b?.recency ?? 1,
          repeat: b?.repeat ?? 1,
          critique: b?.critique ?? 1,
        };
      })(),
      createdAt: r.createdAt,
      isSeed: r.isSeed,
      redacted: !open,
    };
  });
}

export function evidenceForUsers(db: Db, userIds: string[]): EvidenceRow[] {
  if (!userIds.length) return [];
  return db.select().from(evidence).where(inArray(evidence.userId, userIds)).all();
}

export function evidenceForReview(db: Db, reviewId: string): EvidenceRow[] {
  return db.select().from(evidence).where(and(eq(evidence.reviewId, reviewId))).all();
}
