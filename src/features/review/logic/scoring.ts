/** Criteria scoring for sign-off: 1–5 per criterion, weighted by the brief's criterion weights. Pure. */
import type { Criterion } from "@/contracts/domain";

export const SCORE_MIN = 1;
export const SCORE_MAX = 5;

/** Weighted mean of the scored criteria (0 when nothing is scored). Unscored criteria do not count. */
export function weightedScore(criteria: readonly Criterion[], scores: Readonly<Record<string, number | undefined>>): number {
  let total = 0;
  let weight = 0;
  for (const c of criteria) {
    const s = scores[c.id];
    if (s === undefined) continue;
    const w = c.weight > 0 ? c.weight : 1;
    total += s * w;
    weight += w;
  }
  return weight === 0 ? 0 : Math.round((total / weight) * 10) / 10;
}

/** An approval should score every criterion; other decisions may score some or none. */
export function missingScores(criteria: readonly Criterion[], scores: Readonly<Record<string, number | undefined>>): Criterion[] {
  return criteria.filter((c) => scores[c.id] === undefined);
}
