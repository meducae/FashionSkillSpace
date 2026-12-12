/**
 * AI Talent Intelligence (`talent_match`): ranks ONLY the candidates the house's search returned, using only
 * the verified evidence the house may see; every claim must cite that person's evidence ids. Names, photos,
 * headlines and locations are deliberately NOT sent to the model (they are not evidence and invite bias).
 * OWNER: atelier-ai.
 */
import { eq, inArray } from "drizzle-orm";
import { talentMatchSchema, type TalentMatch } from "@/contracts/ai";
import { canViewProject, loadProjectFactsMany } from "@/server/authz";
import { brands, briefs, evidence, projects, users } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import type { AiEvidenceRef, TalentMatchRequest } from "@/features/ai/api-types";
import { buildTalentMatchPrompt } from "../prompts/talent-match";
import { validateTalentMatch } from "../validate/talent-match";
import { loadBriefForHouse } from "./project-plan";
import type { TaskDefinition, TaskEnv } from "./types";

const MAX_EVIDENCE_PER_CANDIDATE = 10;
const clip = (text: string | null | undefined, max: number) =>
  !text ? "" : text.length > max ? `${text.slice(0, max - 1)}…` : text;

interface Internal {
  evidenceByCandidate: Array<[string, string[]]>;
}

function candidateRows(env: TaskEnv, ids: readonly string[]) {
  const unique = [...new Set(ids)];
  const rows = env.ctx.db.select().from(users).where(inArray(users.id, unique)).all();
  if (rows.length !== unique.length) throw new AppError("invalid_input", "unknown candidate id");
  return unique.map((id) => rows.find((r) => r.id === id)!);
}

/**
 * Evidence the HOUSE may see — evaluated as the house, never as the requesting person. The run is readable by
 * every member of the house, so personal access (a rep who is also a member or mentor of a private project)
 * must not pull that project's evidence into a shared run (QA-012). Counts: public projects and projects
 * answering one of this house's briefs; evidence without a project (e.g. mentor verification) is public.
 */
function houseVisibleEvidence(env: TaskEnv, brandId: string, userIds: string[]) {
  const db = env.ctx.db;
  const rows = userIds.length ? db.select().from(evidence).where(inArray(evidence.userId, userIds)).all() : [];
  const projectIds = rows.map((r) => r.projectId).filter((x): x is string => !!x);
  const house = { id: `house:${brandId}`, brandIds: [brandId] };
  const facts = loadProjectFactsMany(db, null, projectIds);
  return rows.filter((r) => {
    if (!r.projectId) return true;
    const f = facts.get(r.projectId);
    return !!f && canViewProject(house, f);
  });
}

export const talentMatchTask: TaskDefinition<TalentMatchRequest, TalentMatch> = {
  kind: "talent_match",
  outputSchema: talentMatchSchema,
  salvage: { recommendations: { reasons: true, gaps: true } },

  scope(env, input) {
    const { brief } = loadBriefForHouse(env, input.briefId, "talent.search");
    candidateRows(env, input.candidateIds);
    return { projectId: null, designId: null, versionId: null, briefId: brief.id };
  },

  async build(env, input) {
    const db = env.ctx.db;
    const { brief: b, house } = loadBriefForHouse(env, input.briefId, "talent.search");
    const people = candidateRows(env, input.candidateIds);
    const items = houseVisibleEvidence(
      env,
      b.brandId,
      people.map((p) => p.id),
    );

    const projectTitles = new Map(
      items.some((i) => i.projectId)
        ? db
            .select({ id: projects.id, title: projects.title })
            .from(projects)
            .where(inArray(projects.id, items.map((i) => i.projectId).filter((x): x is string => !!x)))
            .all()
            .map((p) => [p.id, p.title])
        : [],
    );
    const briefIds = items.map((i) => i.briefId).filter((x): x is string => !!x);
    const briefInfo = new Map(
      briefIds.length
        ? db
            .select({ id: briefs.id, title: briefs.title, house: brands.name })
            .from(briefs)
            .innerJoin(brands, eq(brands.id, briefs.brandId))
            .where(inArray(briefs.id, briefIds))
            .all()
            .map((r) => [r.id, { title: r.title, house: r.house }])
        : [],
    );

    const evidenceByCandidate: Array<[string, string[]]> = [];
    const candidates = people.map((person) => {
      const own = items
        .filter((i) => i.userId === person.id)
        .map((i) => ({ row: i, weight: i.credibility * i.outcome * i.scope }))
        .sort((a, b) => b.weight - a.weight || (a.row.createdAt < b.row.createdAt ? 1 : -1))
        .slice(0, MAX_EVIDENCE_PER_CANDIDATE);
      evidenceByCandidate.push([person.id, own.map((e) => e.row.id)]);
      return {
        userId: person.id,
        primaryRole: person.primaryRole,
        disciplines: person.disciplines.slice(0, 8),
        evidence: own.map(({ row, weight }) => ({
          id: row.id,
          kind: row.kind,
          role: row.role,
          skills: row.skills,
          project: row.projectId ? (projectTitles.get(row.projectId) ?? null) : null,
          brief: row.briefId ? (briefInfo.get(row.briefId) ?? null) : null,
          verifiedBy: row.verifierRole,
          scores: row.criteriaScores.map((s) => ({ criterion: s.name, score: s.score })),
          statement: clip(row.statement, 280),
          date: row.createdAt.slice(0, 10),
          weight: Math.round(weight * 100) / 100,
        })),
      };
    });

    const totalEvidence = candidates.reduce((n, c) => n + c.evidence.length, 0);
    return {
      context: {
        brief: {
          title: b.title,
          house,
          summary: clip(b.summary, 1000),
          creativeDirection: clip(b.creativeDirection, 1200),
          requiredRoles: b.requiredRoles,
          requirements: b.requirements.map((r) => clip(r, 240)),
          evaluationCriteria: b.evaluationCriteria.map((c) => ({ name: c.name, description: clip(c.description, 240), weight: c.weight })),
        },
        candidates,
        refs: { brief: { id: b.id, title: b.title, house } },
      },
      views: [],
      internal: { evidenceByCandidate } satisfies Internal,
      stats: { candidates: candidates.length, evidence: totalEvidence },
    };
  },

  prompt(built, _input, locale) {
    const c = built.context as { brief: Record<string, unknown>; candidates: Record<string, unknown>[] };
    return buildTalentMatchPrompt({ brief: c.brief, candidates: c.candidates, locale });
  },

  validate(output, built) {
    const internal = built.internal as Internal;
    return validateTalentMatch(output, {
      evidenceByCandidate: new Map(internal.evidenceByCandidate.map(([id, ev]) => [id, new Set(ev)])),
    });
  },

  summarize(context) {
    const c = context as {
      refs: { brief: { id: string; title: string; house: string } };
      candidates: {
        userId: string;
        evidence: {
          id: string;
          kind: AiEvidenceRef["kind"];
          role: AiEvidenceRef["role"];
          project: string | null;
          brief: { title: string; house: string } | null;
          verifiedBy: AiEvidenceRef["verifiedBy"];
          date: string;
        }[];
      }[];
    };
    const evidenceIndex: Record<string, AiEvidenceRef> = {};
    for (const candidate of c.candidates)
      for (const e of candidate.evidence)
        evidenceIndex[e.id] = { userId: candidate.userId, kind: e.kind, role: e.role, project: e.project, brief: e.brief, verifiedBy: e.verifiedBy, date: e.date };
    return {
      kind: "talent_match",
      brief: c.refs.brief,
      candidates: c.candidates.length,
      evidence: c.candidates.reduce((n, x) => n + x.evidence.length, 0),
      candidateIds: c.candidates.map((x) => x.userId),
      evidenceIndex,
    };
  },
};
