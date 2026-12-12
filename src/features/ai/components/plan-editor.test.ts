import { describe, expect, it } from "vitest";
import type { ProjectPlan } from "@/contracts/ai";
import { cleanPlan, countEdits, planIssues } from "./plan-editor";

const base: ProjectPlan = {
  title: "Resort",
  summary: "s",
  roles: [{ role: "designer", count: 1, responsibility: "r", why: "w" }],
  milestones: [{ key: "m1", title: "Develop", dueInDays: 7, deliverables: ["Looks"] }],
  tasks: [
    { key: "t1", title: "A", description: "", role: "designer", milestoneKey: "m1", dependsOn: [] },
    { key: "t2", title: "B", description: "", role: "designer", milestoneKey: "m1", dependsOn: ["t1"] },
  ],
  evaluationCriteria: [
    { key: "c1", name: "Fit", description: "", weight: 60 },
    { key: "c2", name: "Craft", description: "", weight: 40 },
  ],
  deliverables: [],
  risks: [],
  questionsForBrand: [],
};

describe("planIssues", () => {
  it("accepts a valid plan", () => {
    expect(planIssues(base)).toEqual([]);
  });

  it("flags loops, weights, empty sections and missing names", () => {
    expect(planIssues({ ...base, tasks: base.tasks.map((t) => (t.key === "t1" ? { ...t, dependsOn: ["t2"] } : t)) })).toEqual(["cycle"]);
    expect(planIssues({ ...base, evaluationCriteria: [{ key: "c1", name: "Fit", description: "", weight: 70 }] })).toEqual(["weights"]);
    expect(planIssues({ ...base, tasks: [] })).toEqual(["empty"]);
    expect(planIssues({ ...base, milestones: [{ ...base.milestones[0], title: "  " }] })).toEqual(["titles"]);
  });
});

describe("countEdits / cleanPlan", () => {
  it("counts changed top-level fields", () => {
    expect(countEdits(base, base)).toBe(0);
    expect(countEdits(base, { ...base, title: "Resort 2028", risks: ["x"] })).toBe(2);
  });

  it("trims text and drops empty list lines on approve (Enter while typing keeps them)", () => {
    const typed = { ...base, title: " Resort ", deliverables: ["Lookbook ", "", "  GLB exports"], milestones: [{ ...base.milestones[0], deliverables: ["", " Looks "] }] };
    const clean = cleanPlan(typed);
    expect(clean.title).toBe("Resort");
    expect(clean.deliverables).toEqual(["Lookbook", "GLB exports"]);
    expect(clean.milestones[0].deliverables).toEqual(["Looks"]);
  });
});
