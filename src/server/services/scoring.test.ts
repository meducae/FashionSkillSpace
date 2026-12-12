import { describe, expect, it } from "vitest";
import {
  approvalCredibility,
  approvalOutcome,
  bandFor,
  computeSkillScores,
  computeWeights,
  mentorCredibility,
  projectContribution,
  recencyFactor,
  SCORING,
  type ScoringItem,
  type WeightInput,
} from "./scoring";

const NOW = new Date("2026-12-13T12:00:00.000Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

function approval(id: string, projectId: string, opts: Partial<WeightInput> = {}): WeightInput {
  return {
    id,
    userId: "u",
    kind: "approved_version",
    verifierId: `ver-${projectId}`,
    eventKey: `review-${id}`,
    credibility: approvalCredibility({ actingForHouse: false, teamArtDirector: true }),
    outcome: approvalOutcome([4, 4, 4]),
    scope: SCORING.scope.brief,
    createdAt: daysAgo(30),
    ...opts,
  };
}

function score(items: WeightInput[], projects: Record<string, string>, skills: ScoringItem["skills"] = ["colour_direction"]) {
  const weights = computeWeights(items, NOW);
  return computeSkillScores(
    items.map((i) => ({
      id: i.id,
      projectId: projects[i.id] ?? null,
      sourceKey: i.eventKey + i.id,
      skills,
      weight: weights.get(i.id) ?? 0,
      createdAt: i.createdAt,
    })),
  );
}

describe("Proof of Skill scoring (D-011, D-012)", () => {
  it("5 verified projects outweigh 100 activities and 100 approvals inside one project", () => {
    // Five projects, one approval each, by five different team art directors.
    const five = Array.from({ length: 5 }, (_, i) => approval(`five-${i}`, `p${i}`));
    const fiveScore = score(five, Object.fromEntries(five.map((e, i) => [e.id, `p${i}`])))[0];

    // 100 activities (versions saved, notes written) never become evidence at all → no score.
    expect(score([], {})).toEqual([]);

    // 100 approvals in a single project from the same verifier (the worst-case "volume" profile).
    const hundred = Array.from({ length: 100 }, (_, i) => approval(`h-${i}`, "solo", { verifierId: "ver-solo", eventKey: `r-${i}` }));
    const hundredScore = score(hundred, Object.fromEntries(hundred.map((e) => [e.id, "solo"])))[0];
    // Even 100 approvals from 100 different verifiers in one project stay capped by per-project diminishing returns.
    const manyVerifiers = Array.from({ length: 100 }, (_, i) => approval(`m-${i}`, "solo", { verifierId: `v-${i}` }));
    const manyScore = score(manyVerifiers, Object.fromEntries(manyVerifiers.map((e) => [e.id, "solo"])))[0];

    expect(fiveScore.score).toBeGreaterThan(hundredScore.score);
    expect(fiveScore.score).toBeGreaterThan(manyScore.score);
    expect(fiveScore.projectCount).toBe(5);
    expect(manyScore.projectCount).toBe(1);
  });

  it("weights house verifiers above the team's own art director, and diminishes repeated pairs", () => {
    const house = approvalCredibility({ actingForHouse: true, teamArtDirector: true });
    const team = approvalCredibility({ actingForHouse: false, teamArtDirector: true });
    expect(house).toBeGreaterThan(team);
    expect(mentorCredibility(true)).toBeGreaterThan(mentorCredibility(false));
    const pair = [approval("a", "p1", { verifierId: "x", eventKey: "r1", createdAt: daysAgo(10) }), approval("b", "p1", { verifierId: "x", eventKey: "r2", createdAt: daysAgo(5) })];
    const w = computeWeights(pair, NOW);
    expect(w.get("b")!).toBeLessThan(w.get("a")!);
    expect(w.get("b")! / w.get("a")!).toBeCloseTo(SCORING.pairDecay, 1);
  });

  it("counts critique (review_given) at 0.1 until an independent outcome agrees", () => {
    const base: WeightInput = { ...approval("c", "p1"), kind: "review_given", verifierId: null, credibility: 1, outcome: 1 };
    const unconfirmed = computeWeights([base], NOW).get("c")!;
    const agreed = computeWeights([{ ...base, critiqueAgreed: true }], NOW).get("c")!;
    expect(unconfirmed).toBeCloseTo(agreed * SCORING.critiqueUnconfirmed, 4);
  });

  it("keeps only the strongest item per verifiable event (shortlist → selection)", () => {
    const items: ScoringItem[] = [
      { id: "s1", projectId: "p", sourceKey: "submission:1:u:designer", skills: ["brief_interpretation"], weight: 0.6, createdAt: daysAgo(3) },
      { id: "s2", projectId: "p", sourceKey: "submission:1:u:designer", skills: ["brief_interpretation"], weight: 1, createdAt: daysAgo(1) },
    ];
    const [s] = computeSkillScores(items);
    expect(s.evidenceCount).toBe(1);
    expect(s.topEvidenceIds).toEqual(["s2"]);
    expect(s.score).toBe(Math.round(100 * (1 - Math.exp(-1 / SCORING.saturation))));
  });

  it("has sane building blocks", () => {
    expect(approvalOutcome([])).toBe(SCORING.outcome.approvalWithoutScores);
    expect(approvalOutcome([5, 5])).toBe(1);
    expect(approvalOutcome([1])).toBe(0.5);
    expect(recencyFactor(daysAgo(0), NOW)).toBeCloseTo(1);
    expect(recencyFactor(daysAgo(730), NOW)).toBeCloseTo(0.5);
    expect(recencyFactor(daysAgo(5000), NOW)).toBe(SCORING.recency.floor);
    expect(projectContribution([1, 1, 1, 1])).toBeCloseTo(3.25);
    expect(bandFor(0)).toBe("emerging");
    expect(bandFor(30)).toBe("proficient");
    expect(bandFor(55)).toBe("advanced");
    expect(bandFor(80)).toBe("distinguished");
  });
});
