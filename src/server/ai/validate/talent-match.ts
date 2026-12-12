/**
 * Validation for Talent Intelligence output. The AI may only rank people the brand's search returned, and
 * every claim must cite evidence that belongs to that person (architecture §6). Reasons citing foreign or
 * unknown evidence are dropped; a recommendation left without reasons is dropped. Ranking keeps the model's
 * order within fit bands (strong → promising → partial). OWNER: atelier-ai.
 */
import type { TalentMatch } from "@/contracts/ai";
import type { Dropped } from "../structured";

export interface TalentRefs {
  /** candidate userId → ids of the evidence items the model was shown for that candidate */
  evidenceByCandidate: ReadonlyMap<string, ReadonlySet<string>>;
}

const FIT_ORDER = { strong: 0, promising: 1, partial: 2 } as const;

export function validateTalentMatch(match: TalentMatch, refs: TalentRefs): { output: TalentMatch; dropped: Dropped[] } {
  const dropped: Dropped[] = [];
  const seen = new Set<string>();
  const recommendations: TalentMatch["recommendations"] = [];

  match.recommendations.forEach((rec, i) => {
    const path = `recommendations[${i}]`;
    const evidence = refs.evidenceByCandidate.get(rec.userId);
    if (!evidence) {
      dropped.push({ path, reason: `unknown_candidate:${rec.userId}` });
      return;
    }
    if (seen.has(rec.userId)) {
      dropped.push({ path, reason: `duplicate:${rec.userId}` });
      return;
    }
    const reasons = rec.reasons.filter((reason, j) => {
      const foreign = reason.evidenceIds.find((id) => !evidence.has(id));
      if (foreign !== undefined) {
        dropped.push({ path: `${path}.reasons[${j}]`, reason: `foreign_evidence:${foreign}` });
        return false;
      }
      return true;
    });
    if (reasons.length === 0) {
      dropped.push({ path, reason: `no_valid_reasons:${rec.userId}` });
      return;
    }
    seen.add(rec.userId);
    recommendations.push({ ...rec, reasons: reasons.map((r) => ({ ...r, evidenceIds: [...new Set(r.evidenceIds)] })) });
  });

  const ranked = recommendations
    .map((rec, index) => ({ rec, index }))
    .sort((a, b) => FIT_ORDER[a.rec.fit] - FIT_ORDER[b.rec.fit] || a.index - b.index)
    .map(({ rec }) => rec);

  return { output: { ...match, recommendations: ranked }, dropped };
}
