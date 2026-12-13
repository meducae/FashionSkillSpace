/**
 * Evidence creation (only from verifiable events) and effective weights. OWNER: atelier-platform.
 * Decisions: D-011 (weighted, diminishing per project), D-012 (scope-aware skills, credibility tiers).
 *
 *   recordApprovalEvidence  — sign-off approval → approved_version evidence per credited contributor
 *                             (skills = evidenceSkills(changes they authored in the reviewed span)) +
 *                             review_given for the reviewer (low weight until an independent outcome agrees)
 *   recordSelectionEvidence — house shortlists/selects a submission → brief_selection evidence per member
 *   recordMentorEvidence    — mentor verification → mentor_verification evidence
 *   loadWeights / skillScoresFor — effective weights (pair + critique factors) and SkillScores
 */
import { and, eq, gt, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { capabilitiesFor } from "@/contracts/roles";
import type { DesignState, StateChange } from "@/contracts/design-state";
import type { Criterion, SkillScore, VersionCredit } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { ROLE_SKILLS, SKILLS, type SkillId } from "@/contracts/skills";
import { createInitialState, diffStates } from "@/lib/design-state";
import { evidenceSkills } from "@/lib/evidence-skills";
import { newId } from "@/lib/ids";
import type { Ctx } from "../context";
import type { Db } from "../db";
import {
  assets,
  brandMembers,
  brands,
  briefs,
  evidence,
  notes,
  projectMembers,
  projects,
  reviewDecisions,
  reviews,
  submissions,
  submissionVersions,
  versions,
} from "../db/schema";
import { parseState, type VersionRow } from "../dto/versions";
import {
  approvalOutcome,
  approvalTier,
  computeSkillScores,
  computeWeightBreakdowns,
  mentorTier,
  SCORING,
  tierCredibility,
  type WeightBreakdown,
  type WeightInput,
} from "./scoring";

type EvidenceInsert = typeof evidence.$inferInsert;
export type EvidenceRow = typeof evidence.$inferSelect;

const CREATIVE_ROLES: ReadonlySet<ProjectRole> = new Set([
  "designer",
  "textile_specialist",
  "3d_artist",
  "stylist",
  "photographer",
  "model",
  "art_director",
]);

/* ------------------------------------------------------------------ */
/* Reviewed span (D-012)                                               */
/* ------------------------------------------------------------------ */

/**
 * The reviewed span of an approval of version V: V and its ancestors on the same lane, back to (excluding)
 * the previous approved version. Oldest first.
 */
export function reviewedSpan(db: Db, version: VersionRow, approvedReviewIdToIgnore?: string): VersionRow[] {
  const lane = new Map(
    db
      .select()
      .from(versions)
      .where(eq(versions.alternativeId, version.alternativeId))
      .all()
      .map((v) => [v.id, v]),
  );
  const approved = new Set(
    db
      .select({ versionId: reviews.versionId })
      .from(reviews)
      .where(
        and(
          eq(reviews.designId, version.designId),
          eq(reviews.status, "approved"),
          approvedReviewIdToIgnore ? sql`${reviews.id} <> ${approvedReviewIdToIgnore}` : sql`1 = 1`,
        ),
      )
      .all()
      .map((r) => r.versionId),
  );
  const span: VersionRow[] = [];
  let cursor: VersionRow | undefined = version;
  while (cursor) {
    if (cursor.id !== version.id && approved.has(cursor.id)) break;
    span.push(cursor);
    cursor = cursor.parentId ? lane.get(cursor.parentId) : undefined;
  }
  return span.reverse();
}

/** Deterministic changes a version introduced. V1 counts its base only when the garment was built in-project. */
function versionChanges(db: Db, v: VersionRow, parentState: DesignState | null): StateChange[] {
  const state = parseState(v);
  if (parentState) return diffStates(parentState, state);
  const base = db.select({ projectId: assets.projectId }).from(assets).where(eq(assets.id, state.base.assetId)).get();
  const initial = createInitialState(state.base);
  const changes = diffStates(initial, state);
  if (base && base.projectId !== null) changes.unshift({ scope: "base", field: "asset", from: "", to: state.base.assetId });
  return changes;
}

/**
 * Verified standing of a verifier (D-platform-10): a member of a verified house or education partner, or someone a
 * house / verified partner has itself verified. Throwaway accounts have none.
 */
export function verifierStanding(db: Db, userId: string): boolean {
  const member = db
    .select({ id: brands.id })
    .from(brandMembers)
    .innerJoin(brands, eq(brands.id, brandMembers.brandId))
    .where(and(eq(brandMembers.userId, userId), eq(brands.verified, true)))
    .get();
  if (member) return true;
  return !!db
    .select({ id: evidence.id })
    .from(evidence)
    .where(and(eq(evidence.userId, userId), sql`${evidence.credibility} >= ${SCORING.credibility.house}`, sql`${evidence.verifierId} <> ${userId}`))
    .get();
}

/** Brand (house / school) memberships per user. */
function membershipsOf(db: Db, userIds: string[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const ids = [...new Set(userIds)];
  if (!ids.length) return out;
  for (const m of db.select({ userId: brandMembers.userId, brandId: brandMembers.brandId }).from(brandMembers).where(inArray(brandMembers.userId, ids)).all())
    out.set(m.userId, new Set([...(out.get(m.userId) ?? []), m.brandId]));
  return out;
}

function isHouseMember(db: Db, userId: string, brandId: string | null): boolean {
  if (!brandId) return false;
  return !!db
    .select({ userId: brandMembers.userId })
    .from(brandMembers)
    .where(and(eq(brandMembers.userId, userId), eq(brandMembers.brandId, brandId)))
    .get();
}

function approvedPiecesInProject(db: Db, projectId: string, includeDesignId: string): number {
  const ids = new Set(
    db
      .selectDistinct({ designId: reviews.designId })
      .from(reviews)
      .where(and(eq(reviews.projectId, projectId), eq(reviews.status, "approved")))
      .all()
      .map((r) => r.designId),
  );
  ids.add(includeDesignId);
  return ids.size;
}

/* ------------------------------------------------------------------ */
/* Approval evidence                                                   */
/* ------------------------------------------------------------------ */

export interface ApprovalContext {
  reviewId: string;
  decisionId: string;
  version: VersionRow;
  projectId: string;
  briefId: string | null;
  briefBrandId: string | null;
  reviewerId: string;
  reviewerRole: ProjectRole;
  criteria: Criterion[];
  scores: { criterionId: string; score: number }[];
  /** The reviewer's own words (decision summary) — evidence statements quote the VERIFIER, never the contributor. */
  summary: string;
}

/** Insert D-012 evidence for an approval inside the decision's transaction. Returns the new evidence ids. */
export function recordApprovalEvidence(tx: Db, ctx: Ctx, a: ApprovalContext): string[] {
  const at = ctx.now().toISOString();
  const span = reviewedSpan(tx, a.version, a.reviewId);
  const parentStates = new Map<string, DesignState>();
  const parentIds = span.map((v) => v.parentId).filter((x): x is string => !!x);
  if (parentIds.length)
    for (const p of tx.select().from(versions).where(inArray(versions.id, parentIds)).all()) parentStates.set(p.id, parseState(p));
  const changesByVersion = new Map(
    span.map((v) => [v.id, versionChanges(tx, v, v.parentId ? (parentStates.get(v.parentId) ?? null) : null)]),
  );

  const pairs = new Map<string, { userId: string; role: ProjectRole }>();
  for (const v of span)
    for (const c of v.credits as VersionCredit[]) {
      const key = `${c.userId}:${c.role}`;
      if (!pairs.has(key)) pairs.set(key, { userId: c.userId, role: c.role });
    }
  const rolesCreditedInSpan = new Set([...pairs.values()].map((p) => p.role)).size;

  // D-014: fit notes resolved within the span count as demonstrated fit assessment for their authors — only when
  // someone else who may resolve notes resolved them (a self-resolved note proves nothing).
  const spanStart = span[0]?.parentId
    ? (tx.select({ at: versions.createdAt }).from(versions).where(eq(versions.id, span[0].parentId)).get()?.at ?? "")
    : "";
  const fitNotes = tx
    .select({ authorId: notes.authorId, resolvedById: notes.resolvedById })
    .from(notes)
    .where(
      and(
        eq(notes.designId, a.version.designId),
        eq(notes.kind, "fit"),
        isNull(notes.parentId),
        isNotNull(notes.resolvedAt),
        spanStart ? gt(notes.resolvedAt, spanStart) : sql`1 = 1`,
        lte(notes.resolvedAt, at),
      ),
    )
    .all();
  const resolvers = new Map(
    tx
      .select({ userId: projectMembers.userId, roles: projectMembers.roles })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, a.projectId))
      .all()
      .map((m) => [m.userId, m.roles]),
  );
  const projectOwner = tx.select({ ownerId: projects.ownerId }).from(projects).where(eq(projects.id, a.projectId)).get()?.ownerId;
  const canResolve = (userId: string | null) =>
    !!userId && capabilitiesFor(resolvers.get(userId) ?? [], userId === projectOwner).has("note.resolve");
  const resolvedFitNotes = new Map<string, number>();
  for (const n of fitNotes)
    if (n.authorId && n.resolvedById && n.resolvedById !== n.authorId && canResolve(n.resolvedById))
      resolvedFitNotes.set(n.authorId, (resolvedFitNotes.get(n.authorId) ?? 0) + 1);
  if (resolvedFitNotes.size) {
    const memberRoles = new Map(
      tx
        .select({ userId: projectMembers.userId, roles: projectMembers.roles })
        .from(projectMembers)
        .where(and(eq(projectMembers.projectId, a.projectId), inArray(projectMembers.userId, [...resolvedFitNotes.keys()])))
        .all()
        .map((m) => [m.userId, m.roles]),
    );
    for (const userId of resolvedFitNotes.keys()) {
      const roles = memberRoles.get(userId) ?? [];
      const role = roles.find((r) => ROLE_SKILLS[r].includes("fit_assessment"));
      if (!role) continue;
      const key = `${userId}:${role}`;
      if (!pairs.has(key)) pairs.set(key, { userId, role });
    }
  }
  const criteriaNames = new Map(a.criteria.map((c) => [c.id, c.name]));
  const scored = a.scores.map((s) => ({ criterionId: s.criterionId, name: criteriaNames.get(s.criterionId) ?? s.criterionId, score: s.score }));
  const briefCriteriaScored = !!a.briefId && a.scores.length > 0 && a.criteria.length > 0;
  const pieces = approvedPiecesInProject(tx, a.projectId, a.version.designId);
  const actingForHouse = isHouseMember(tx, a.reviewerId, a.briefBrandId);
  const tier = approvalTier({
    actingForHouse,
    teamArtDirector: a.reviewerRole === "art_director",
    established: actingForHouse || verifierStanding(tx, a.reviewerId),
  });
  const credibility = tierCredibility(tier);
  const outcome = approvalOutcome(a.scores.map((s) => s.score));
  const scope = a.briefId ? SCORING.scope.brief : SCORING.scope.team;

  // A house approving its own staff's work on its own brief is not independent verification (product walkthrough).
  const houseStaff = actingForHouse && a.briefBrandId
    ? new Set(
        tx
          .select({ userId: brandMembers.userId })
          .from(brandMembers)
          .where(eq(brandMembers.brandId, a.briefBrandId))
          .all()
          .map((m) => m.userId),
      )
    : new Set<string>();
  const rows: EvidenceInsert[] = [];
  for (const pair of pairs.values()) {
    if (pair.userId === a.reviewerId) continue; // self-approval carries no weight — never recorded
    if (houseStaff.has(pair.userId)) continue;
    const changes = span
      .filter((v) => v.authorId === pair.userId || (v.credits as VersionCredit[]).some((c) => c.userId === pair.userId))
      .flatMap((v) => changesByVersion.get(v.id) ?? []);
    const skills = evidenceSkills({
      role: pair.role,
      changes,
      briefCriteriaScored,
      approvedPiecesInProject: pieces,
      rolesCreditedInSpan,
      resolvedFitNotes: resolvedFitNotes.get(pair.userId) ?? 0,
    });
    if (!skills.length) continue;
    rows.push({
      id: newId("evd"),
      userId: pair.userId,
      kind: "approved_version",
      role: pair.role,
      skills,
      projectId: a.projectId,
      briefId: a.briefId,
      versionId: a.version.id,
      reviewId: a.reviewId,
      decisionId: a.decisionId,
      verifierId: a.reviewerId,
      verifierRole: a.reviewerRole,
      // The verifier's words; the contributor's own notes stay in the version credits.
      statement: a.summary.trim().slice(0, 1200),
      criteriaScores: scored,
      credibility,
      credibilityTier: tier,
      outcome,
      scope,
      // One source per approved version and contributor: re-approving the same version (another review) never adds
      // a second item; a more credible re-approval (e.g. the house after the team AD) replaces it in scoring.
      sourceKey: `approval:${a.version.id}:${pair.userId}:${pair.role}`,
      isSeed: !!ctx.seed,
      createdAt: at,
    });
  }

  // The reviewer's critique: recorded, weighted very low until an independent outcome agrees (D-012). It carries
  // ONLY critique — art direction is never earned from one's own decision, only from outcomes others decide
  // (a house shortlisting/selecting work the AD directed; product walkthrough rule).
  const critiqueSkills = SKILLS.filter((s) => s === "critique" && ROLE_SKILLS[a.reviewerRole].includes(s));
  if (critiqueSkills.length) {
    rows.push({
      id: newId("evd"),
      userId: a.reviewerId,
      kind: "review_given",
      role: a.reviewerRole,
      skills: critiqueSkills,
      projectId: a.projectId,
      briefId: a.briefId,
      versionId: a.version.id,
      reviewId: a.reviewId,
      decisionId: a.decisionId,
      verifierId: null,
      verifierRole: null,
      statement: a.summary.trim().slice(0, 1200),
      criteriaScores: scored,
      credibility: SCORING.credibility.critique,
      credibilityTier: "critique",
      outcome: SCORING.outcome.critique,
      scope,
      sourceKey: `critique:${a.version.id}:${a.reviewerId}`,
      isSeed: !!ctx.seed,
      createdAt: at,
    });
  }
  if (rows.length) tx.insert(evidence).values(rows).run();
  return rows.map((r) => r.id!);
}

/* ------------------------------------------------------------------ */
/* Brief selection evidence                                            */
/* ------------------------------------------------------------------ */

/**
 * A house shortlists/selects a submission: every creative member of the team gets brief_selection evidence for
 * the skills they demonstrated in the submitted versions' history (D-012 rules), plus brief interpretation
 * where their role can evidence it, plus art direction for the team's art director.
 */
export function recordSelectionEvidence(
  tx: Db,
  ctx: Ctx,
  s: {
    submissionId: string;
    projectId: string;
    briefId: string;
    status: "shortlisted" | "selected";
    deciderId: string;
    /** The house's own words (decision feedback). */
    feedback: string;
  },
): string[] {
  const at = ctx.now().toISOString();
  const briefBrandId = tx.select({ brandId: briefs.brandId }).from(briefs).where(eq(briefs.id, s.briefId)).get()?.brandId ?? null;
  // The house's own people are the house: its decision is not independent evidence for them.
  const houseStaff = new Set(
    briefBrandId
      ? tx
          .select({ userId: brandMembers.userId })
          .from(brandMembers)
          .where(eq(brandMembers.brandId, briefBrandId))
          .all()
          .map((m) => m.userId)
      : [],
  );
  const members = tx
    .select()
    .from(projectMembers)
    .where(eq(projectMembers.projectId, s.projectId))
    .all()
    .filter((m) => !houseStaff.has(m.userId));
  const versionIds = tx
    .select({ versionId: submissionVersions.versionId })
    .from(submissionVersions)
    .where(eq(submissionVersions.submissionId, s.submissionId))
    .all()
    .map((r) => r.versionId);
  // Full history of the submitted pieces (every version of their designs up to the submitted ones).
  const submitted = versionIds.length ? tx.select().from(versions).where(inArray(versions.id, versionIds)).all() : [];
  const designIds = [...new Set(submitted.map((v) => v.designId))];
  const all = designIds.length ? tx.select().from(versions).where(inArray(versions.designId, designIds)).all() : [];
  const byId = new Map(all.map((v) => [v.id, v]));
  const history = new Map<string, VersionRow>();
  for (const v of submitted) {
    let cursor: VersionRow | undefined = v;
    while (cursor && !history.has(cursor.id)) {
      history.set(cursor.id, cursor);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    }
  }
  const ordered = [...history.values()];
  const changes = new Map(
    ordered.map((v) => {
      const parent = v.parentId ? byId.get(v.parentId) : undefined;
      return [v.id, versionChanges(tx, v, parent ? parseState(parent) : null)];
    }),
  );
  const rolesCredited = new Set(ordered.flatMap((v) => (v.credits as VersionCredit[]).map((c) => c.role))).size;
  const pieces = designIds.length;
  const historyIds = ordered.map((v) => v.id);
  // Art direction is evidenced by the AD's own decisions on the submitted history (sign-offs they gave).
  const directed = new Set(
    historyIds.length
      ? tx
          .select({ reviewerId: reviewDecisions.reviewerId })
          .from(reviewDecisions)
          .innerJoin(reviews, eq(reviews.id, reviewDecisions.reviewId))
          .where(and(inArray(reviews.versionId, historyIds), inArray(reviewDecisions.decision, ["approve", "request_changes"])))
          .all()
          .map((r) => r.reviewerId)
      : [],
  );
  // Fit notes on the submitted pieces, resolved by someone else.
  const fitAuthors = new Map<string, number>();
  if (designIds.length)
    for (const n of tx
      .select({ authorId: notes.authorId, resolvedById: notes.resolvedById })
      .from(notes)
      .where(and(inArray(notes.designId, designIds), eq(notes.kind, "fit"), isNull(notes.parentId), isNotNull(notes.resolvedAt)))
      .all())
      if (n.authorId && n.resolvedById && n.resolvedById !== n.authorId) fitAuthors.set(n.authorId, (fitAuthors.get(n.authorId) ?? 0) + 1);

  const rows: EvidenceInsert[] = [];
  for (const m of members) {
    if (m.userId === s.deciderId) continue;
    for (const role of m.roles) {
      if (!CREATIVE_ROLES.has(role)) continue;
      // Only people whose work is in the selected submission: authored/credited changes, sign-offs given (AD),
      // or fit notes acted upon (model). Late joiners and passengers get nothing.
      const mine = ordered
        .filter((v) => v.authorId === m.userId || (v.credits as VersionCredit[]).some((c) => c.userId === m.userId && c.role === role))
        .flatMap((v) => changes.get(v.id) ?? []);
      const directedWork = role === "art_director" && directed.has(m.userId);
      const fitWork = fitAuthors.get(m.userId) ?? 0;
      if (!mine.length && !directedWork && !fitWork) continue;
      const skills = new Set<SkillId>(
        evidenceSkills({
          role,
          changes: mine,
          briefCriteriaScored: true,
          approvedPiecesInProject: pieces,
          rolesCreditedInSpan: rolesCredited,
          resolvedFitNotes: fitWork,
        }),
      );
      if (directedWork) {
        skills.add("art_direction");
        if (ROLE_SKILLS[role].includes("brief_interpretation")) skills.add("brief_interpretation");
      } else if (skills.size && ROLE_SKILLS[role].includes("brief_interpretation")) {
        skills.add("brief_interpretation");
      }
      if (!skills.size) continue;
      rows.push({
        id: newId("evd"),
        userId: m.userId,
        kind: "brief_selection",
        role,
        skills: SKILLS.filter((x) => skills.has(x)),
        projectId: s.projectId,
        briefId: s.briefId,
        versionId: submitted.length === 1 ? submitted[0].id : null,
        submissionId: s.submissionId,
        verifierId: s.deciderId,
        verifierRole: "brand_rep",
        statement: s.feedback.trim().slice(0, 1200),
        criteriaScores: [],
        credibility: SCORING.credibility.house,
        credibilityTier: "house",
        outcome: s.status === "selected" ? SCORING.outcome.selected : SCORING.outcome.shortlisted,
        scope: SCORING.scope.brief,
        sourceKey: `submission:${s.submissionId}:${m.userId}:${role}`,
        isSeed: !!ctx.seed,
        createdAt: at,
      });
    }
  }
  if (rows.length) tx.insert(evidence).values(rows).run();
  return rows.map((r) => r.id!);
}

/* ------------------------------------------------------------------ */
/* Mentor verification evidence                                        */
/* ------------------------------------------------------------------ */

export function mentorOfVerifiedPartner(db: Db, mentorId: string): boolean {
  return !!db
    .select({ id: brands.id })
    .from(brandMembers)
    .innerJoin(brands, eq(brands.id, brandMembers.brandId))
    .where(and(eq(brandMembers.userId, mentorId), eq(brands.kind, "education"), eq(brands.verified, true)))
    .get();
}

export function recordMentorEvidence(
  tx: Db,
  ctx: Ctx,
  m: {
    mentorId: string;
    learnerId: string;
    projectId: string | null;
    briefId: string | null;
    versionId: string | null;
    role: ProjectRole;
    skills: SkillId[];
    statement: string;
  },
): string {
  const id = newId("evd");
  tx.insert(evidence)
    .values({
      id,
      userId: m.learnerId,
      kind: "mentor_verification",
      role: m.role,
      skills: SKILLS.filter((s) => m.skills.includes(s)),
      projectId: m.projectId,
      briefId: m.briefId,
      versionId: m.versionId,
      verifierId: m.mentorId,
      verifierRole: "mentor",
      statement: m.statement.slice(0, 1200),
      criteriaScores: [],
      ...(() => {
        const tier = mentorTier(mentorOfVerifiedPartner(tx, m.mentorId), verifierStanding(tx, m.mentorId));
        return { credibility: tierCredibility(tier), credibilityTier: tier };
      })(),
      outcome: SCORING.outcome.mentor,
      scope: SCORING.scope.mentored,
      sourceKey: `mentor:${id}`,
      isSeed: !!ctx.seed,
      createdAt: ctx.now().toISOString(),
    })
    .run();
  return id;
}

/* ------------------------------------------------------------------ */
/* Weights and scores                                                  */
/* ------------------------------------------------------------------ */

const eventKeyOf = (r: EvidenceRow) => r.reviewId ?? r.submissionId ?? r.id;

/** review_given items whose approval an independent outcome agreed with. */
function agreedCritiques(db: Db, rows: EvidenceRow[]): Set<string> {
  const critiques = rows.filter((r) => r.kind === "review_given" && r.versionId);
  if (!critiques.length) return new Set();
  const versionIds = [...new Set(critiques.map((r) => r.versionId!))];
  const selections = db
    .select({ versionId: submissionVersions.versionId, deciderId: submissions.decidedById })
    .from(submissionVersions)
    .innerJoin(submissions, eq(submissions.id, submissionVersions.submissionId))
    .where(and(inArray(submissionVersions.versionId, versionIds), inArray(submissions.status, ["shortlisted", "selected"])))
    .all();
  const houseApprovals = db
    .select({ versionId: evidence.versionId, verifierId: evidence.verifierId })
    .from(evidence)
    .where(
      and(
        inArray(evidence.versionId, versionIds),
        eq(evidence.kind, "approved_version"),
        sql`${evidence.credibility} >= ${SCORING.credibility.house}`,
      ),
    )
    .all();
  // Agreement must come from outside the critic's own house(s): a house confirming its own staff is not independent.
  const memberships = membershipsOf(db, [
    ...critiques.map((r) => r.userId),
    ...selections.map((s) => s.deciderId).filter((x): x is string => !!x),
    ...houseApprovals.map((h) => h.verifierId).filter((x): x is string => !!x),
  ]);
  const independent = (critic: string, other: string | null) => {
    if (!other || other === critic) return false;
    const mine = memberships.get(critic) ?? new Set<string>();
    return ![...(memberships.get(other) ?? [])].some((b) => mine.has(b));
  };
  const out = new Set<string>();
  for (const r of critiques) {
    if (selections.some((s) => s.versionId === r.versionId && independent(r.userId, s.deciderId))) out.add(r.id);
    else if (houseApprovals.some((h) => h.versionId === r.versionId && independent(r.userId, h.verifierId))) out.add(r.id);
  }
  return out;
}

/** Effective weights for the given rows, computed over each user's complete evidence (pair factors need it). */
export function loadWeights(db: Db, rows: EvidenceRow[], now: Date): Map<string, number> {
  return new Map([...loadWeightBreakdowns(db, rows, now)].map(([id, b]) => [id, b.weight]));
}

/** Weights with every factor, for explaining them in the UI. */
export function loadWeightBreakdowns(db: Db, rows: EvidenceRow[], now: Date): Map<string, WeightBreakdown> {
  if (!rows.length) return new Map();
  const userIds = [...new Set(rows.map((r) => r.userId))];
  const all = db.select().from(evidence).where(inArray(evidence.userId, userIds)).all();
  const agreed = agreedCritiques(db, all);
  const inputs: WeightInput[] = all.map((r) => ({
    id: r.id,
    userId: r.userId,
    kind: r.kind,
    verifierId: r.verifierId,
    eventKey: eventKeyOf(r),
    credibility: r.credibility,
    outcome: r.outcome,
    scope: r.scope,
    createdAt: r.createdAt,
    critiqueAgreed: agreed.has(r.id),
  }));
  return computeWeightBreakdowns(inputs, now);
}

/** SkillScores per user from ALL their evidence (redacted items still count; see dto/collab.ts). */
export function skillScoresFor(db: Db, userIds: string[], now: Date): Map<string, SkillScore[]> {
  const out = new Map<string, SkillScore[]>(userIds.map((id) => [id, []]));
  if (!userIds.length) return out;
  const rows = db.select().from(evidence).where(inArray(evidence.userId, userIds)).all();
  const weights = loadWeights(db, rows, now);
  for (const userId of userIds) {
    const mine = rows.filter((r) => r.userId === userId);
    out.set(
      userId,
      computeSkillScores(
        mine.map((r) => ({
          id: r.id,
          projectId: r.projectId,
          sourceKey: r.sourceKey,
          skills: r.skills,
          weight: weights.get(r.id) ?? 0,
          createdAt: r.createdAt,
        })),
      ),
    );
  }
  return out;
}
