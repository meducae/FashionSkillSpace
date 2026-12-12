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
