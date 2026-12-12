import { describe, expect, it } from "vitest";
import { cleanDependencies, dependentsOf, hasCycle, normaliseWeights, weightsSum } from "./plan";

const t = (key: string, dependsOn: string[] = []) => ({ key, dependsOn });

describe("cleanDependencies", () => {
  it("removes unknown, self and duplicate dependencies", () => {
    const { tasks, issues } = cleanDependencies([t("a", ["a", "x", "b", "b"]), t("b")]);
    expect(tasks.map((x) => x.dependsOn)).toEqual([["b"], []]);
    expect(issues.map((i) => i.kind)).toEqual(["self", "unknown", "duplicate"]);
  });

  it("breaks every cycle at its forward edge and leaves acyclic graphs alone", () => {
    const { tasks, issues } = cleanDependencies([t("a", ["c"]), t("b", ["a"]), t("c", ["b"]), t("d", ["e"]), t("e", ["d"])]);
    expect(hasCycle(tasks)).toBe(false);
    expect(issues).toEqual([
      { task: "a", dependency: "c", kind: "cycle" },
      { task: "d", dependency: "e", kind: "cycle" },
    ]);
    const clean = cleanDependencies([t("a"), t("b", ["a"]), t("c", ["a", "b"])]);
    expect(clean.issues).toEqual([]);
  });

  it("does not mutate the input", () => {
    const input = [t("a", ["b"]), t("b", ["a"])];
    cleanDependencies(input);
    expect(input).toEqual([t("a", ["b"]), t("b", ["a"])]);
  });
});

describe("dependentsOf", () => {
  it("finds transitive dependents", () => {
    expect([...dependentsOf([t("a"), t("b", ["a"]), t("c", ["b"]), t("d")], "a")].sort()).toEqual(["b", "c"]);
  });
});

describe("normaliseWeights", () => {
  it("sums to exactly 100 with largest remainders", () => {
    expect(normaliseWeights([30, 30, 30])).toEqual([34, 33, 33]);
    expect(normaliseWeights([1, 1, 1, 1, 1, 1, 1])).toEqual([15, 15, 14, 14, 14, 14, 14]);
    expect(normaliseWeights([40, 60])).toEqual([40, 60]);
    expect(normaliseWeights([0, 0])).toEqual([50, 50]);
    expect(normaliseWeights([-5, Number.NaN, 10])).toEqual([0, 0, 100]);
    expect(normaliseWeights([])).toEqual([]);
    for (const ws of [[12.5, 33.3, 54.2], [1, 2, 3, 4, 5, 6, 7, 8], [99, 1, 1]]) {
      expect(normaliseWeights(ws).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });

  it("weightsSum tolerates garbage", () => {
    expect(weightsSum([10, 20.5, Number.NaN])).toBe(30.5);
  });
});
