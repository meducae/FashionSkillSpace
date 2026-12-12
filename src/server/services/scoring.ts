/**
 * Proof of Skill scoring (architecture §4, decisions D-011 and D-012). Pure functions. OWNER: atelier-platform.
 *
 *   weight = credibility × outcome × scope × recency × pairFactor × critiqueFactor
 *
 * - credibility (stored on the evidence when it is recorded — who verified it):
 *   a reviewer acting for the brief's house, or a mentor of a verified education partner → 1.0;
 *   any other mentor → 0.7; an art director on the same team → 0.6; anyone else → 0.4; self → never recorded.
 *   Verifiers without verified standing of their own (not a member of a verified house/school and never verified by
 *   one) count 0.15 whatever their role — a throwaway "friend" account cannot mint credible evidence (D-platform-10).
 * - outcome: sign-off approval 0.5–1.0 from the mean criteria score (0.8 without scores);
 *   brief selection 1.0, shortlist 0.6; mentor verification 0.7.
 * - scope: what was at stake — a house brief 1.0, a team project 0.7, mentored practice 0.6.
 * - recency: halves every two years, never below 0.35.
 * - pairFactor: repeated verifications between the same verifier and contributor diminish (×0.6 per earlier event).
 * - critiqueFactor: `review_given` evidence counts 0.1 unless an independent outcome agreed with the approval
 *   (the house later shortlisted/selected the work, or a house reviewer approved it too).
 *
 * Aggregation per skill: one item per verifiable event (strongest wins), then per project only the best three
 * items count fully and the rest decay geometrically (×¼ each), so a hundred approvals inside one project
 * cannot outweigh several independently verified projects. score = 100·(1 − e^(−raw/3)).
 * Activity (versions saved, notes written) never enters these functions.
 */
import type { SkillBand, SkillId } from "@/contracts/skills";
import type { EvidenceKind, SkillScore } from "@/contracts/domain";

export const SCORING = {
  credibility: { house: 1, educationPartner: 1, mentor: 0.7, teamArtDirector: 0.6, other: 0.4, unestablished: 0.15, critique: 1 },
  outcome: { approvalWithoutScores: 0.8, selected: 1, shortlisted: 0.6, mentor: 0.7, critique: 1 },
  scope: { brief: 1, team: 0.7, mentored: 0.6 },
  recency: { halfLifeDays: 730, floor: 0.35 },
  pairDecay: 0.6,
  critiqueUnconfirmed: 0.1,
  fullItemsPerProject: 3,
  tailDecay: 0.25,
  saturation: 3,
  bands: { proficient: 30, advanced: 55, distinguished: 80 },
} as const;

const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

export type CredibilityTier = "house" | "education_partner" | "mentor" | "team_art_director" | "other" | "unestablished" | "critique";

/** Credibility tier of the verifier of a sign-off approval. `established` = the verifier has verified standing. */
export function approvalTier(opts: { actingForHouse: boolean; teamArtDirector: boolean; established?: boolean }): CredibilityTier {
  if (opts.actingForHouse) return "house";
  if (opts.established === false) return "unestablished";
  return opts.teamArtDirector ? "team_art_director" : "other";
}

export function mentorTier(verifiedEducationPartner: boolean, established = true): CredibilityTier {
  if (verifiedEducationPartner) return "education_partner";
  return established ? "mentor" : "unestablished";
}

export function tierCredibility(tier: CredibilityTier): number {
  switch (tier) {
    case "house":
      return SCORING.credibility.house;
    case "education_partner":
      return SCORING.credibility.educationPartner;
    case "mentor":
      return SCORING.credibility.mentor;
    case "team_art_director":
      return SCORING.credibility.teamArtDirector;
    case "other":
      return SCORING.credibility.other;
    case "unestablished":
      return SCORING.credibility.unestablished;
    case "critique":
      return SCORING.credibility.critique;
  }
}

/** Tier of rows recorded before tiers were stored (derived from kind + credibility). */
export function deriveTier(kind: EvidenceKind, credibility: number): CredibilityTier {
  if (kind === "review_given") return "critique";
  if (credibility >= SCORING.credibility.house) return kind === "mentor_verification" ? "education_partner" : "house";
  if (credibility >= SCORING.credibility.mentor) return "mentor";
  if (credibility >= SCORING.credibility.teamArtDirector) return "team_art_director";
  if (credibility >= SCORING.credibility.other) return "other";
  return "unestablished";
}

export function approvalCredibility(opts: { actingForHouse: boolean; teamArtDirector: boolean; established?: boolean }): number {
  return tierCredibility(approvalTier(opts));
}

export function mentorCredibility(verifiedEducationPartner: boolean, established = true): number {
  return tierCredibility(mentorTier(verifiedEducationPartner, established));
}

/** Criteria scores are 1–5. */
export function approvalOutcome(scores: number[]): number {
  const valid = scores.filter((s) => Number.isFinite(s));
  if (!valid.length) return SCORING.outcome.approvalWithoutScores;
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const clamped = Math.min(5, Math.max(1, mean));
  return round4(0.5 + 0.5 * ((clamped - 1) / 4));
}

export function recencyFactor(createdAt: string, now: Date): number {
  const ageDays = Math.max(0, (now.getTime() - Date.parse(createdAt)) / 86_400_000);
  return Math.max(SCORING.recency.floor, 0.5 ** (ageDays / SCORING.recency.halfLifeDays));
}

export interface WeightInput {
  id: string;
  userId: string;
  kind: EvidenceKind;
  verifierId: string | null;
  /** The verifiable event (review id, submission id…) — items of one event share a pair position. */
  eventKey: string;
  credibility: number;
  outcome: number;
  scope: number;
  createdAt: string;
  /** For review_given: an independent outcome agreed with this approval. */
  critiqueAgreed?: boolean;
}

export interface WeightBreakdown {
  weight: number;
  credibility: number;
  outcome: number;
  scope: number;
  recency: number;
  /** 0.6^k for the k-th repeated verification by the same verifier. */
  repeat: number;
  /** 0.1 for an unconfirmed critique, else 1. */
  critique: number;
}

/** Effective weight of every item, including the pair and critique factors (needs all of a user's evidence). */
export function computeWeights(items: WeightInput[], now: Date): Map<string, number> {
  return new Map([...computeWeightBreakdowns(items, now)].map(([id, b]) => [id, b.weight]));
}

/** The same computation, keeping every factor (so the UI can explain a weight). */
export function computeWeightBreakdowns(items: WeightInput[], now: Date): Map<string, WeightBreakdown> {
  const pairOrder = new Map<string, string[]>(); // `${user}:${verifier}` → event keys, oldest first
  for (const item of [...items].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))) {
    if (!item.verifierId) continue;
    const key = `${item.userId}:${item.verifierId}`;
    const events = pairOrder.get(key) ?? [];
    if (!events.includes(item.eventKey)) events.push(item.eventKey);
    pairOrder.set(key, events);
  }
  const out = new Map<string, WeightBreakdown>();
  for (const item of items) {
    const recency = recencyFactor(item.createdAt, now);
    const position = item.verifierId ? (pairOrder.get(`${item.userId}:${item.verifierId}`)?.indexOf(item.eventKey) ?? 0) : 0;
    const repeat = SCORING.pairDecay ** Math.max(0, position);
    const critique = item.kind === "review_given" && !item.critiqueAgreed ? SCORING.critiqueUnconfirmed : 1;
    out.set(item.id, {
      weight: round4(item.credibility * item.outcome * item.scope * recency * repeat * critique),
      credibility: item.credibility,
      outcome: item.outcome,
      scope: item.scope,
      recency: round4(recency),
      repeat: round4(repeat),
      critique,
    });
  }
  return out;
}

export function bandFor(score: number): SkillBand {
  if (score >= SCORING.bands.distinguished) return "distinguished";
  if (score >= SCORING.bands.advanced) return "advanced";
  if (score >= SCORING.bands.proficient) return "proficient";
  return "emerging";
}

export interface ScoringItem {
  id: string;
  /** Items without a project are their own group. */
  projectId: string | null;
  /** The verifiable event; only the strongest item per source counts. */
  sourceKey: string;
  skills: readonly SkillId[];
  weight: number;
  createdAt: string;
}

/** Contribution of one project's items for a skill: best N in full, the rest decaying geometrically. */
export function projectContribution(weights: number[]): number {
  const sorted = [...weights].sort((a, b) => b - a);
  let total = 0;
  sorted.forEach((w, k) => {
    const factor =
      k < SCORING.fullItemsPerProject ? 1 : SCORING.tailDecay ** (k - SCORING.fullItemsPerProject + 1);
    total += w * factor;
  });
  return total;
}

export function computeSkillScores(items: ScoringItem[]): SkillScore[] {
  // One item per verifiable event (e.g. a shortlist later upgraded to a selection).
  const bySource = new Map<string, ScoringItem>();
  for (const item of items) {
    if (!(item.weight > 0)) continue;
    const seen = bySource.get(item.sourceKey);
    if (!seen || item.weight > seen.weight) bySource.set(item.sourceKey, item);
  }
  const deduped = [...bySource.values()];
  const skills = new Set(deduped.flatMap((i) => i.skills));
  const scores: SkillScore[] = [];
  for (const skillId of skills) {
    const relevant = deduped.filter((i) => i.skills.includes(skillId));
    const groups = new Map<string, number[]>();
    for (const i of relevant) {
      const key = i.projectId ?? `solo:${i.id}`;
      groups.set(key, [...(groups.get(key) ?? []), i.weight]);
    }
    let raw = 0;
    for (const weights of groups.values()) raw += projectContribution(weights);
    if (raw <= 0) continue;
    const score = Math.round(100 * (1 - Math.exp(-raw / SCORING.saturation)));
    scores.push({
      skillId,
      band: bandFor(score),
      score,
      evidenceCount: relevant.length,
      projectCount: new Set(relevant.map((i) => i.projectId).filter(Boolean)).size,
      topEvidenceIds: [...relevant]
        .sort((a, b) => b.weight - a.weight || (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, 5)
        .map((i) => i.id),
    });
  }
  return scores.sort((a, b) => b.score - a.score || (a.skillId < b.skillId ? -1 : 1));
}
