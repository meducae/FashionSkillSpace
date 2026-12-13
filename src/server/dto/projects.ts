/** Mappers for projects, briefs, activity, invitations, submissions, shortlists, portfolio. OWNER: atelier-platform. */
import { asc, eq, inArray, sql } from "drizzle-orm";
import type {
  ActivityDTO,
  BriefDTO,
  InvitationDTO,
  MilestoneDTO,
  PortfolioItemDTO,
  ProjectDetail,
  ProjectSummary,
  ShortlistEntryDTO,
  SubmissionDTO,
  TaskDTO,
} from "@/contracts/domain";
import { projectCapabilities, type ProjectFacts, type Subject } from "../authz";
import type { Db } from "../db";
import {
  activity,
  brands as brandsTable,
  briefs,
  designs,
  invitations,
  milestones,
  portfolioItems,
  projectMembers,
  projects,
  shortlistEntries,
  submissions,
  submissionVersions,
  tasks,
  versionPreviews,
  versions,
} from "../db/schema";
import { loadBrandSummaries, loadUserSummaries, mustUser } from "./people";
import { approvedVersionIds, blobUrl, versionDetails, versionSummaries } from "./versions";

export type ProjectRow = typeof projects.$inferSelect;
export type BriefRow = typeof briefs.$inferSelect;

/* ------------------------------------------------------------------ */
/* Briefs                                                              */
/* ------------------------------------------------------------------ */

export function briefDTOs(db: Db, rows: BriefRow[]): BriefDTO[] {
  if (!rows.length) return [];
  const brands = loadBrandSummaries(
    db,
    rows.map((b) => b.brandId),
  );
  const houseCovers = new Map(
    db
      .select({ id: brandsTable.id, coverUrl: brandsTable.coverUrl })
      .from(brandsTable)
      .where(inArray(brandsTable.id, [...new Set(rows.map((b) => b.brandId))]))
      .all()
      .map((b) => [b.id, b.coverUrl]),
  );
  const people = loadUserSummaries(
    db,
    rows.map((b) => b.planApprovedById),
  );
  const teams = new Map(
    db
      .select({ briefId: projects.briefId, n: sql<number>`count(*)` })
      .from(projects)
      .where(
        inArray(
          projects.briefId,
          rows.map((b) => b.id),
        ),
      )
      .groupBy(projects.briefId)
      .all()
      .map((r) => [r.briefId!, Number(r.n)]),
  );
  return rows.map((b) => ({
    id: b.id,
    brand: brands.get(b.brandId)!,
    title: b.title,
    summary: b.summary,
    creativeDirection: b.creativeDirection,
    targetAudience: b.targetAudience,
    identity: b.identity,
    requirements: b.requirements,
    deliverables: b.deliverables,
    timeline: { opensAt: b.opensAt, submissionDeadline: b.submissionDeadline, reviewDate: b.reviewDate },
    requiredRoles: b.requiredRoles,
    evaluationCriteria: b.evaluationCriteria,
    compensation: b.compensation,
    ipTerms: b.ipTerms,
    portfolioPolicy: b.portfolioPolicy,
    // For "after_decision": the actual decision when the house closed the brief, else the planned review date.
    decisionAt: b.portfolioPolicy === "after_decision" ? (b.decidedAt ?? b.reviewDate ?? null) : null,
    status: b.status,
    coverUrl: b.coverUrl ?? houseCovers.get(b.brandId) ?? null,
    teamsCount: teams.get(b.id) ?? 0,
    aiPlanRunId: b.aiPlanRunId,
    plan: b.plan ?? null,
    planApprovedBy: b.planApprovedById ? (people.get(b.planApprovedById) ?? null) : null,
    createdAt: b.createdAt,
    isSeed: b.isSeed,
  }));
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

const VIEW_PREFERENCE = ["three_quarter", "front", "back", "left", "right", "detail"];

/**
 * Imagery for projects without an explicit cover: the most recent approved version's preview (three-quarter view
 * first), else the most recent preview of any version. Callers only map projects the viewer can see, and preview
 * blobs are readable by exactly those viewers.
 */
function fallbackCovers(db: Db, projectIds: string[]): Map<string, string> {
  const out = new Map<string, string>();
  if (!projectIds.length) return out;
  const rows = db
    .select({ projectId: designs.projectId, versionId: versions.id, createdAt: versions.createdAt, view: versionPreviews.view, hash: versionPreviews.blobHash })
    .from(versionPreviews)
    .innerJoin(versions, eq(versions.id, versionPreviews.versionId))
    .innerJoin(designs, eq(designs.id, versions.designId))
    .where(inArray(designs.projectId, projectIds))
    .all();
  if (!rows.length) return out;
  const approved = approvedVersionIds(db, [...new Set(rows.map((r) => r.versionId))]);
  const rank = (r: (typeof rows)[number]) => [approved.has(r.versionId) ? 1 : 0, r.createdAt, -VIEW_PREFERENCE.indexOf(r.view)] as const;
  const better = (a: (typeof rows)[number], b: (typeof rows)[number]) => {
    const [ra, rb] = [rank(a), rank(b)];
    if (ra[0] !== rb[0]) return ra[0] > rb[0];
    if (ra[1] !== rb[1]) return ra[1] > rb[1];
    return ra[2] > rb[2];
  };
  const best = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    const current = best.get(r.projectId);
    if (!current || better(r, current)) best.set(r.projectId, r);
  }
  for (const [projectId, r] of best) out.set(projectId, blobUrl(r.hash));
  return out;
}

export function projectSummaries(db: Db, rows: ProjectRow[]): ProjectSummary[] {
  if (!rows.length) return [];
  const ids = rows.map((p) => p.id);
  const covers = fallbackCovers(
    db,
    rows.filter((p) => !p.coverUrl).map((p) => p.id),
  );
  const members = db
    .select()
    .from(projectMembers)
    .where(inArray(projectMembers.projectId, ids))
    .orderBy(asc(projectMembers.joinedAt))
    .all();
  const people = loadUserSummaries(
    db,
    members.map((m) => m.userId),
  );
  const briefIds = rows.map((p) => p.briefId).filter((x): x is string => !!x);
  const briefRows = new Map(
    briefIds.length
      ? db
          .select({ id: briefs.id, title: briefs.title, brandId: briefs.brandId })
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
  const designCounts = new Map(
    db
      .select({ projectId: designs.projectId, n: sql<number>`count(*)` })
      .from(designs)
      .where(inArray(designs.projectId, ids))
      .groupBy(designs.projectId)
      .all()
      .map((r) => [r.projectId, Number(r.n)]),
  );
  return rows.map((p) => {
    const brief = p.briefId ? briefRows.get(p.briefId) : undefined;
    return {
      id: p.id,
      title: p.title,
      description: p.description,
      visibility: p.visibility,
      status: p.status,
      brief: brief ? { id: brief.id, title: brief.title, brand: brands.get(brief.brandId)! } : null,
      coverUrl: p.coverUrl ?? covers.get(p.id) ?? null,
      members: members
        .filter((m) => m.projectId === p.id)
        .map((m) => ({
          user: mustUser(people, m.userId),
          roles: m.roles,
          isOwner: m.userId === p.ownerId,
          joinedAt: m.joinedAt,
        })),
      designsCount: designCounts.get(p.id) ?? 0,
      updatedAt: p.updatedAt,
      isSeed: p.isSeed,
    };
  });
}

export function projectDetail(db: Db, row: ProjectRow, subject: Subject | null, facts: ProjectFacts): ProjectDetail {
  const [summary] = projectSummaries(db, [row]);
  const milestoneRows = db
    .select()
    .from(milestones)
    .where(eq(milestones.projectId, row.id))
    .orderBy(asc(milestones.order))
    .all();
  const taskRows = db.select().from(tasks).where(eq(tasks.projectId, row.id)).orderBy(asc(tasks.order)).all();
  const people = loadUserSummaries(
    db,
    taskRows.map((t) => t.assigneeId),
  );
  const plan =
    milestoneRows.length || taskRows.length
      ? {
          milestones: milestoneRows.map(
            (m): MilestoneDTO => ({ id: m.id, title: m.title, dueAt: m.dueAt, order: m.order }),
          ),
          tasks: taskRows.map(
            (t): TaskDTO => ({
              id: t.id,
              milestoneId: t.milestoneId,
              title: t.title,
              description: t.description,
              role: t.role,
              assignee: t.assigneeId ? (people.get(t.assigneeId) ?? null) : null,
              status: t.status,
              dependsOn: t.dependsOn,
              sourceAiRunId: t.sourceAiRunId,
            }),
          ),
        }
      : null;
  return { ...summary, viewerCapabilities: projectCapabilities(subject, facts), plan };
}

/* ------------------------------------------------------------------ */
/* Activity                                                            */
/* ------------------------------------------------------------------ */

export function activityDTOs(db: Db, rows: (typeof activity.$inferSelect)[]): ActivityDTO[] {
  const people = loadUserSummaries(
    db,
    rows.map((a) => a.actorId),
  );
  return rows.map((a) => ({
    id: a.id,
    projectId: a.projectId,
    actor: a.actorId ? (people.get(a.actorId) ?? null) : null,
    verb: a.verb,
    objectId: a.objectId,
    summary: a.summary,
    createdAt: a.createdAt,
  }));
}

/* ------------------------------------------------------------------ */
/* Invitations, shortlist                                              */
/* ------------------------------------------------------------------ */

export function invitationDTOs(db: Db, rows: (typeof invitations.$inferSelect)[]): InvitationDTO[] {
  if (!rows.length) return [];
  const people = loadUserSummaries(
    db,
    rows.flatMap((i) => [i.userId, i.invitedById]),
  );
  const projectIds = rows.map((i) => i.projectId).filter((x): x is string => !!x);
  const projectRows = new Map(
    projectIds.length
      ? db
          .select({ id: projects.id, title: projects.title })
          .from(projects)
          .where(inArray(projects.id, projectIds))
          .all()
          .map((p) => [p.id, p])
      : [],
  );
  const briefIds = rows.map((i) => i.briefId).filter((x): x is string => !!x);
  const briefRows = new Map(
    briefIds.length
      ? db
          .select({ id: briefs.id, title: briefs.title, brandId: briefs.brandId })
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
  return rows.map((i) => {
    const project = i.projectId ? projectRows.get(i.projectId) : undefined;
    const brief = i.briefId ? briefRows.get(i.briefId) : undefined;
    return {
      id: i.id,
      kind: i.kind,
      project: project ? { id: project.id, title: project.title } : null,
      brief: brief ? { id: brief.id, title: brief.title, brand: brands.get(brief.brandId)! } : null,
      roles: i.roles,
      message: i.message,
      invitedBy: mustUser(people, i.invitedById),
      invitee: mustUser(people, i.userId),
      status: i.status,
      createdAt: i.createdAt,
      respondedAt: i.respondedAt,
      isSeed: i.isSeed,
    };
  });
}

export function shortlistDTOs(db: Db, rows: (typeof shortlistEntries.$inferSelect)[]): ShortlistEntryDTO[] {
  if (!rows.length) return [];
  const people = loadUserSummaries(
    db,
    rows.flatMap((r) => [r.userId, r.addedById]),
  );
  const briefRows = new Map(
    db
      .select({ id: briefs.id, title: briefs.title })
      .from(briefs)
      .where(
        inArray(
          briefs.id,
          rows.map((r) => r.briefId),
        ),
      )
      .all()
      .map((b) => [b.id, b]),
  );
  return rows.map((r) => ({
    id: r.id,
    brief: briefRows.get(r.briefId)!,
    user: mustUser(people, r.userId),
    addedBy: mustUser(people, r.addedById),
    note: r.note,
    aiRunId: r.aiRunId,
    createdAt: r.createdAt,
  }));
}

/* ------------------------------------------------------------------ */
/* Submissions and portfolio                                           */
/* ------------------------------------------------------------------ */

export function submissionDTOs(db: Db, rows: (typeof submissions.$inferSelect)[]): SubmissionDTO[] {
  if (!rows.length) return [];
  const ids = rows.map((s) => s.id);
  const links = db
    .select()
    .from(submissionVersions)
    .where(inArray(submissionVersions.submissionId, ids))
    .orderBy(asc(submissionVersions.order))
    .all();
  const versionMap = new Map(
    links.length
      ? versionSummaries(
          db,
          db
            .select()
            .from(versions)
            .where(
              inArray(
                versions.id,
                links.map((l) => l.versionId),
              ),
            )
            .all(),
        ).map((v) => [v.id, v])
      : [],
  );
  const projectMap = new Map(
    projectSummaries(
      db,
      db
        .select()
        .from(projects)
        .where(
          inArray(
            projects.id,
            rows.map((s) => s.projectId),
          ),
        )
        .all(),
    ).map((p) => [p.id, p]),
  );
  const briefRows = new Map(
    db
      .select({ id: briefs.id, title: briefs.title })
      .from(briefs)
      .where(
        inArray(
          briefs.id,
          rows.map((s) => s.briefId),
        ),
      )
      .all()
      .map((b) => [b.id, b]),
  );
  const people = loadUserSummaries(
    db,
    rows.map((s) => s.submittedById),
  );
  return rows.map((s) => ({
    id: s.id,
    brief: briefRows.get(s.briefId)!,
    project: projectMap.get(s.projectId)!,
    versions: links
      .filter((l) => l.submissionId === s.id)
      .map((l) => versionMap.get(l.versionId))
      .filter((v): v is NonNullable<typeof v> => !!v),
    statement: s.statement,
    status: s.status,
    brandFeedback: s.brandFeedback,
    submittedBy: mustUser(people, s.submittedById),
    createdAt: s.createdAt,
  }));
}

export function portfolioDTOs(
  db: Db,
  rows: (typeof portfolioItems.$inferSelect)[],
  evidenceIdsByVersion: Map<string, string[]>,
): PortfolioItemDTO[] {
  if (!rows.length) return [];
  const details = new Map(
    versionDetails(
      db,
      db
        .select()
        .from(versions)
        .where(
          inArray(
            versions.id,
            rows.map((r) => r.versionId),
          ),
        )
        .all(),
    ).map((v) => [v.id, v]),
  );
  const projectRows = new Map(
    db
      .select({ id: projects.id, title: projects.title })
      .from(projects)
      .where(
        inArray(
          projects.id,
          rows.map((r) => r.projectId),
        ),
      )
      .all()
      .map((p) => [p.id, p]),
  );
  const designRows = new Map(
    db
      .select({ id: designs.id, title: designs.title })
      .from(designs)
      .where(
        inArray(
          designs.id,
          rows.map((r) => r.designId),
        ),
      )
      .all()
      .map((d) => [d.id, d]),
  );
  return rows
    .filter((r) => details.has(r.versionId))
    .sort((a, b) => a.order - b.order || (a.createdAt < b.createdAt ? -1 : 1))
    .map((r) => ({
      id: r.id,
      title: r.title,
      statement: r.statement,
      project: projectRows.get(r.projectId)!,
      design: designRows.get(r.designId)!,
      version: details.get(r.versionId)!,
      evidenceIds: evidenceIdsByVersion.get(r.versionId) ?? [],
      order: r.order,
    }));
}
