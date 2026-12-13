/**
 * AI Talent Intelligence (`talent_match`): ranks ONLY the candidates the house's search returned, using only
 * the verified evidence the house may see; every claim must cite that person's evidence ids. Names, photos,
 * headlines and locations are deliberately NOT sent to the model (they are not evidence and invite bias).
 * OWNER: atelier-ai.
 */
import { inArray } from "drizzle-orm";
import { talentMatchSchema, type TalentMatch } from "@/contracts/ai";
import type { EvidenceDTO } from "@/contracts/domain";
import { users } from "@/server/db/schema";
import { evidenceDTOs, evidenceForUsers } from "@/server/dto/collab";
import { selectEvidence } from "./evidence-selection";
import { AppError } from "@/server/errors";
import type { AiEvidenceRef, TalentMatchRequest } from "@/features/ai/api-types";
import { buildTalentMatchPrompt } from "../prompts/talent-match";
import { validateTalentMatch } from "../validate/talent-match";
import { loadBriefForHouse } from "./project-plan";
import type { TaskDefinition, TaskEnv } from "./types";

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
 * Evidence as the HOUSE sees it — never as the requesting person. Talent runs are readable by every member of
 * the house, so personal access (a rep who is also a member or mentor of a private project) must not pull
 * private details into a shared run (QA-012). The platform's own redaction (dto/collab.ts evidenceDTOs) is
 * applied with the house as the subject: evidence from projects the house cannot open stays as proof
 * (verifier role, kind, skills, criteria scores, date, a published brief) with project, version and statement
 * hidden — exactly what any outsider sees on the person's Folio.
 */
function houseEvidence(env: TaskEnv, brandId: string, userIds: string[]): EvidenceDTO[] {
  const house = { id: `house:${brandId}`, brandIds: [brandId] };
  return evidenceDTOs(env.ctx.db, evidenceForUsers(env.ctx.db, userIds), house, env.ctx.now());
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
    const { brief: b, house } = loadBriefForHouse(env, input.briefId, "talent.search");
    const people = candidateRows(env, input.candidateIds);
    const items = houseEvidence(
      env,
      b.brandId,
      people.map((p) => p.id),
    );

    const evidenceByCandidate: Array<[string, string[]]> = [];
    const candidates = people.map((person) => {
      // Strongest, then newest first; the strongest few per skill (§16 C4). The prompt cites in this order.
      const own = selectEvidence(items.filter((e) => e.user.id === person.id));
      evidenceByCandidate.push([person.id, own.map((e) => e.id)]);
      return {
        userId: person.id,
        primaryRole: person.primaryRole,
        disciplines: person.disciplines.slice(0, 8),
        evidence: own.map((e) => ({
          id: e.id,
          kind: e.kind,
          role: e.role,
          skills: e.skills,
          redacted: e.redacted,
          project: e.redacted ? null : (e.project?.title ?? null),
          brief: e.brief ? { title: e.brief.title, house: e.brief.brand.name } : null,
          verifiedBy: e.verifierRole,
          verifierOrg: e.verifierOrg ? { name: e.verifierOrg.name, kind: e.verifierOrg.kind } : null,
          scores: e.criteriaScores.map((s) => ({ criterion: s.name, score: s.score })),
          statement: e.redacted ? "" : clip(e.statement, 280),
          date: e.createdAt.slice(0, 10),
          weight: Math.round(e.weight * 100) / 100,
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
          redacted?: boolean;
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
        evidenceIndex[e.id] = {
          userId: candidate.userId,
          kind: e.kind,
          role: e.role,
          redacted: !!e.redacted,
          project: e.project,
          brief: e.brief,
          verifiedBy: e.verifiedBy,
          date: e.date,
        };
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
