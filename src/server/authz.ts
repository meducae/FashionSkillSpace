/**
 * Authorisation (architecture §5). OWNER: atelier-platform.
 *
 * Pure core (unit-tested matrix):   can(subject, capability, resource), projectCapabilities(), canViewProject()
 * DB-backed helpers:                loadSubject(), loadProjectFacts*(), requireProject(), canReadBlob(),
 *                                   visibleProjectsCondition() for list queries.
 *
 * Rules
 * - Project visibility: private → members; brief → members + members of the brief's house; public → everyone.
 * - Inside a project, capabilities come from the member's roles (src/contracts/roles.ts) plus owner extras.
 *   Non-members who can see a project only get `project.view`. Archived projects are read-only.
 * - House-scoped capabilities (brief.manage, submission.decide, talent.search) require house membership.
 * - A resource the subject cannot see is reported as not found (no existence oracle).
 */
import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import type { BriefStatus, ProjectVisibility } from "@/contracts/domain";
import { capabilitiesFor, type Capability, type ProjectRole } from "@/contracts/roles";
import type { Db } from "./db";
import { blobRefs, brandMembers, briefs, projectMembers, projects } from "./db/schema";
import { AppError } from "./errors";

export interface Subject {
  id: string;
  brandIds: readonly string[];
}

export interface ProjectFacts {
  id: string;
  visibility: ProjectVisibility;
  status: "active" | "submitted" | "archived";
  ownerId: string;
  briefId: string | null;
  briefBrandId: string | null;
  /** The subject's roles in this project; null when the subject is not a member. */
  memberRoles: readonly ProjectRole[] | null;
}

export type Resource =
  | { kind: "project"; project: ProjectFacts }
  | { kind: "brand"; brandId: string }
  | { kind: "platform" };

export const HOUSE_CAPABILITIES: readonly Capability[] = ["brief.manage", "submission.decide", "talent.search"];
const READ_ONLY_WHEN_ARCHIVED: ReadonlySet<Capability> = new Set(["project.view", "project.manage"]);

export function canViewProject(subject: Subject | null, p: ProjectFacts): boolean {
  if (p.visibility === "public") return true;
  if (!subject) return false;
  if (p.memberRoles !== null || p.ownerId === subject.id) return true;
  return p.visibility === "brief" && p.briefBrandId !== null && subject.brandIds.includes(p.briefBrandId);
}

export function projectCapabilities(subject: Subject | null, p: ProjectFacts): Capability[] {
  if (!canViewProject(subject, p)) return [];
  const isOwner = !!subject && subject.id === p.ownerId;
  if (!subject || (p.memberRoles === null && !isOwner)) return ["project.view"];
  let caps = [...capabilitiesFor(p.memberRoles ?? [], isOwner)];
  // House-scoped capabilities never come from a project role.
  caps = caps.filter((c) => !HOUSE_CAPABILITIES.includes(c));
  if (p.status === "archived") caps = caps.filter((c) => READ_ONLY_WHEN_ARCHIVED.has(c));
  return caps;
}

export function can(subject: Subject | null, capability: Capability, resource: Resource): boolean {
  switch (resource.kind) {
    case "project":
      return projectCapabilities(subject, resource.project).includes(capability);
    case "brand":
      return HOUSE_CAPABILITIES.includes(capability) && !!subject && subject.brandIds.includes(resource.brandId);
    case "platform":
      return capability === "talent.search" && !!subject && subject.brandIds.length > 0;
  }
}

/** Briefs: drafts are visible to their house only; published briefs are public. */
export function canViewBrief(subject: Subject | null, brief: { brandId: string; status: BriefStatus }): boolean {
  if (brief.status !== "draft") return true;
  return !!subject && subject.brandIds.includes(brief.brandId);
}

/* ------------------------------------------------------------------ */
/* DB-backed helpers                                                   */
/* ------------------------------------------------------------------ */

export function loadSubject(db: Db, actor: { id: string } | null | undefined): Subject | null {
  if (!actor) return null;
  const brandIds = db
    .select({ brandId: brandMembers.brandId })
    .from(brandMembers)
    .where(eq(brandMembers.userId, actor.id))
    .all()
    .map((r) => r.brandId);
  return { id: actor.id, brandIds };
}

export function loadProjectFactsMany(
  db: Db,
  subjectId: string | null,
  projectIds: Iterable<string>,
): Map<string, ProjectFacts> {
  const ids = [...new Set(projectIds)];
  if (!ids.length) return new Map();
  const rows = db
    .select({
      id: projects.id,
      visibility: projects.visibility,
      status: projects.status,
      ownerId: projects.ownerId,
      briefId: projects.briefId,
      briefBrandId: briefs.brandId,
    })
    .from(projects)
    .leftJoin(briefs, eq(briefs.id, projects.briefId))
    .where(inArray(projects.id, ids))
    .all();
  const roles = new Map<string, ProjectRole[]>();
  if (subjectId) {
    for (const m of db
      .select({ projectId: projectMembers.projectId, roles: projectMembers.roles })
      .from(projectMembers)
      .where(and(eq(projectMembers.userId, subjectId), inArray(projectMembers.projectId, ids)))
      .all())
      roles.set(m.projectId, m.roles);
  }
  return new Map(
    rows.map((r) => [
      r.id,
      {
        id: r.id,
        visibility: r.visibility,
        status: r.status,
        ownerId: r.ownerId,
        briefId: r.briefId,
        briefBrandId: r.briefBrandId ?? null,
        memberRoles: roles.get(r.id) ?? null,
      },
    ]),
  );
}

export function loadProjectFacts(db: Db, subjectId: string | null, projectId: string): ProjectFacts | null {
  return loadProjectFactsMany(db, subjectId, [projectId]).get(projectId) ?? null;
}

/**
 * Load a project the subject must be able to see (else not_found) and act on with `capability`
 * (else unauthenticated for anonymous subjects, forbidden otherwise).
 */
export function requireProject(
  db: Db,
  subject: Subject | null,
  projectId: string,
  capability: Capability = "project.view",
): ProjectFacts {
  const facts = loadProjectFacts(db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) throw new AppError("not_found", "project not found");
  if (!can(subject, capability, { kind: "project", project: facts })) {
    if (!subject) throw new AppError("unauthenticated", "sign in required");
    throw new AppError("forbidden", `missing capability ${capability}`, { capability });
  }
  return facts;
}

/** Throws unless the subject has at least one of `capabilities` in the project. */
export function requireAnyCapability(subject: Subject | null, facts: ProjectFacts, capabilities: Capability[]): void {
  const caps = projectCapabilities(subject, facts);
  if (capabilities.some((c) => caps.includes(c))) return;
  if (!subject) throw new AppError("unauthenticated", "sign in required");
  throw new AppError("forbidden", `missing one of ${capabilities.join(", ")}`, { capability: capabilities[0] });
}

export function requireHouse(subject: Subject | null, brandId: string, capability: Capability): void {
  if (!subject) throw new AppError("unauthenticated", "sign in required");
  if (!can(subject, capability, { kind: "brand", brandId }))
    throw new AppError("forbidden", `missing capability ${capability}`, { capability });
}

/** SQL condition selecting the projects a subject can see (for list queries). */
export function visibleProjectsCondition(subject: Subject | null): SQL {
  const isPublic = eq(projects.visibility, "public");
  if (!subject) return isPublic;
  const conditions: SQL[] = [
    isPublic,
    eq(projects.ownerId, subject.id),
    sql`${projects.id} IN (SELECT ${projectMembers.projectId} FROM ${projectMembers} WHERE ${projectMembers.userId} = ${subject.id})`,
  ];
  if (subject.brandIds.length) {
    conditions.push(
      and(
        eq(projects.visibility, "brief"),
        sql`${projects.briefId} IN (SELECT ${briefs.id} FROM ${briefs} WHERE ${inArray(briefs.brandId, [...subject.brandIds])})`,
      )!,
    );
  }
  return or(...conditions)!;
}

/**
 * Blob access (architecture §5): readable when one of its refs is public, belongs to the subject,
 * or belongs to a project the subject can see.
 */
export function canReadBlob(db: Db, subject: Subject | null, hash: string): boolean {
  const refs = db
    .select({ scope: blobRefs.scope, projectId: blobRefs.projectId, userId: blobRefs.userId })
    .from(blobRefs)
    .where(eq(blobRefs.hash, hash))
    .all();
  if (refs.some((r) => r.scope === "public")) return true;
  if (subject && refs.some((r) => r.scope === "user" && r.userId === subject.id)) return true;
  const projectIds = refs.filter((r) => r.scope === "project" && r.projectId).map((r) => r.projectId!);
  if (!projectIds.length) return false;
  const facts = loadProjectFactsMany(db, subject?.id ?? null, projectIds);
  return [...facts.values()].some((f) => canViewProject(subject, f));
}
