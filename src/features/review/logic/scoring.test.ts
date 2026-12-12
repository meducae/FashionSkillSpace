import { describe, expect, it } from "vitest";
import type { Criterion } from "@/contracts/domain";
import { missingScores, weightedScore } from "./scoring";

const c = (id: string, weight: number): Criterion => ({ id, name: id, description: "", weight });
const criteria = [c("brand", 35), c("colour", 25), c("material", 20), c("line", 20)];

describe("review scoring", () => {
  it("weights scores by the brief's criterion weights", () => {
    expect(weightedScore(criteria, { brand: 5, colour: 4, material: 3, line: 4 })).toBe(4.2);
  });
  it("ignores unscored criteria and returns 0 when nothing is scored", () => {
    expect(weightedScore(criteria, { brand: 4 })).toBe(4);
    expect(weightedScore(criteria, {})).toBe(0);
  });
  it("lists the criteria an approval still has to score", () => {
    expect(missingScores(criteria, { brand: 4, line: 2 }).map((x) => x.id)).toEqual(["colour", "material"]);
  });
});

import { reviewedSpan } from "./span";
import type { VersionSummary } from "@/contracts/domain";

const vs = (id: string, parentId: string | null, alternativeId = "main") => ({ id, parentId, alternativeId }) as unknown as VersionSummary;

describe("reviewedSpan", () => {
  const versions = [vs("v1", null), vs("v2", "v1"), vs("v3", "v2"), vs("v4", null, "alt"), vs("v5", "v4", "alt")];
  const alts = [{ id: "main", forkedFromVersionId: null }, { id: "alt", forkedFromVersionId: "v2" }];
  it("lists base (exclusive) to proposed (inclusive), oldest first", () => {
    expect(reviewedSpan("v3", "v1", versions, alts).map((v) => v.id)).toEqual(["v2", "v3"]);
  });
  it("follows a fork back into the line", () => {
    expect(reviewedSpan("v5", "v2", versions, alts).map((v) => v.id)).toEqual(["v4", "v5"]);
  });
  it("falls back to the proposed version when base is not an ancestor", () => {
    expect(reviewedSpan("v5", "v3", versions, alts).map((v) => v.id)).toEqual(["v5"]);
  });
});
