import { describe, expect, it } from "vitest";
import { briefDraftInput, updateBriefInput } from "@/contracts/api";
import { canComposePlan, composeHandWrittenPlan, daysBetween, emptyForm, toDraftInput, type BriefForm } from "./brief-form";

const labels = {
  responsibility: (r: string) => `does ${r}`,
  milestone: "Submission",
  taskDeliver: (d: string) => `Deliver: ${d}`,
  taskRole: (r: string) => `Work as ${r}`,
};

const filled = (): BriefForm => ({
  ...emptyForm("h-tola"),
  title: "City dress",
  summary: "One dress for the line.",
  deliverables: "Approved line version\nOne colourway\n",
  compensationKind: "production",
  opensAt: "2026-12-01",
  deadline: "2027-01-15",
  roles: [
    { role: "designer", count: 1 },
    { role: "textile_specialist", count: 1 },
  ],
  criteria: [
    { id: "c1", name: "Brand identity", description: "", weight: 60 },
    { id: "c2", name: "Wearability", description: "", weight: 40 },
  ],
});

describe("composeHandWrittenPlan", () => {
  it("builds a schema-valid plan only from the brand's own fields", () => {
    const plan = composeHandWrittenPlan(filled(), labels, "2026-12-13");
    expect(plan).not.toBeNull();
    expect(plan!.roles.map((r) => r.role)).toEqual(["designer", "textile_specialist"]);
    expect(plan!.milestones).toHaveLength(1);
    expect(plan!.milestones[0]!.dueInDays).toBe(45);
    expect(plan!.tasks.map((t) => t.title)).toEqual(["Deliver: Approved line version", "Deliver: One colourway"]);
    expect(plan!.tasks.map((t) => t.role)).toEqual(["designer", "textile_specialist"]);
    expect(plan!.evaluationCriteria.map((c) => c.weight)).toEqual([60, 40]);
    expect(plan!.risks).toEqual([]);
  });

  it("falls back to one task per role when no deliverable is listed", () => {
    const plan = composeHandWrittenPlan({ ...filled(), deliverables: "" }, labels, "2026-12-13");
    expect(plan!.tasks.map((t) => t.key)).toEqual(["role-designer", "role-textile_specialist"]);
  });

  it("refuses without a role, a criterion or a deadline", () => {
    expect(composeHandWrittenPlan({ ...filled(), roles: [] }, labels, "2026-12-13")).toBeNull();
    expect(composeHandWrittenPlan({ ...filled(), criteria: [] }, labels, "2026-12-13")).toBeNull();
    expect(composeHandWrittenPlan({ ...filled(), deadline: "" }, labels, "2026-12-13")).toBeNull();
    expect(composeHandWrittenPlan({ ...filled(), compensationKind: "" }, labels, "2026-12-13")).toBeNull();
    expect(canComposePlan(filled())).toBe(true);
  });
});

describe("toDraftInput", () => {
  it("produces bodies the platform's create and update schemas accept", () => {
    expect(briefDraftInput.safeParse(toDraftInput(filled(), "create")).success).toBe(true);
    expect(updateBriefInput.safeParse(toDraftInput(filled(), "update")).success).toBe(true);
  });
});

describe("daysBetween", () => {
  it("clamps to the plan schema's 0–365 range", () => {
    expect(daysBetween("2027-01-15", "2026-12-01")).toBe(0);
    expect(daysBetween("2026-01-01", "2028-01-01")).toBe(365);
  });
});
