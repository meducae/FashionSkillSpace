/** GET /api/projects/:id/reviewers lists exactly the people requestReview accepts. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../errors";
import { createBriefDraft, publishBrief } from "../services/briefs";
import { requestReview } from "../services/collab";
import { createWorld, type World } from "../test/world";
import { readReviewerOptions } from "./projects";

let w: World;
beforeEach(async () => {
  w = await createWorld();
  for (const [id, role] of [
    ["u-des", "designer"],
    ["u-ad", "art_director"],
    ["u-model", "model"],
    ["u-rep", "brand_rep"],
    ["u-house", "art_director"],
    ["u-out", "designer"],
  ] as const)
    w.person(id, role);
  w.house("h-house", ["u-house", "u-rep"]);
});
afterEach(() => w.cleanup());

const CRITERIA = [
  { id: "c-a", name: "Brand fit", description: "", weight: 50 },
  { id: "c-b", name: "Colour", description: "", weight: 50 },
];

function briefProject(visibility: "brief" | "private") {
  const { briefId } = createBriefDraft(w.ctx, { id: "u-rep" }, {
    brandId: "h-house",
    title: "City dress",
    summary: "One dress.",
    submissionDeadline: "2027-02-01T00:00:00.000Z",
    evaluationCriteria: CRITERIA,
  });
  publishBrief(w.ctx, { id: "u-rep" }, briefId, {
    aiPlanRunId: null,
    plan: {
      title: "Plan",
      summary: "",
      roles: [{ role: "designer", count: 1, responsibility: "", why: "" }],
      milestones: [{ key: "m1", title: "Line", dueInDays: 10, deliverables: [] }],
      tasks: [{ key: "t1", title: "Colour", description: "", role: "designer", milestoneKey: "m1", dependsOn: [] }],
      evaluationCriteria: CRITERIA.map((c) => ({ key: c.id, name: c.name, description: c.description, weight: c.weight })),
      deliverables: [],
      risks: [],
      questionsForBrand: [],
    },
  });
  return w.project("u-des", { briefId, visibility });
}

const ids = (list: ReturnType<typeof readReviewerOptions>) => (list ?? []).map((o) => `${o.via}:${o.user.id}`);

describe("reviewer options", () => {
  it("a new solo project has nobody yet; an invited art director appears", () => {
    const projectId = w.project("u-des");
    expect(readReviewerOptions(w.ctx, { id: "u-des" }, projectId)).toEqual([]);
    w.member(projectId, "u-ad", ["art_director"]);
    w.member(projectId, "u-model", ["model"]);
    expect(ids(readReviewerOptions(w.ctx, { id: "u-des" }, projectId))).toEqual(["member:u-ad"]);
  });

  it("a brief project offers the issuing house's staff, and requesting from them works", async () => {
    const projectId = briefProject("brief");
    expect(ids(readReviewerOptions(w.ctx, { id: "u-des" }, projectId)).sort()).toEqual(["house:u-house", "house:u-rep"]);
    expect(readReviewerOptions(w.ctx, { id: "u-des" }, projectId)?.[0].house).toEqual({ id: "h-house", name: "h-house" });
    const { designId, v1 } = await w.design(projectId, "u-des");
    const review = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v1, baseVersionId: null, title: "First look", message: "", reviewerIds: ["u-house"] });
    expect(review.status).toBe("open");
  });

  it("a private brief project does not offer the house (the project is not visible to them)", () => {
    const projectId = briefProject("private");
    expect(readReviewerOptions(w.ctx, { id: "u-des" }, projectId)).toEqual([]);
  });

  it("is private to members who can request a review", () => {
    const projectId = w.project("u-des");
    w.member(projectId, "u-model", ["model"]);
    expect(readReviewerOptions(w.ctx, { id: "u-out" }, projectId)).toBeNull();
    expect(() => readReviewerOptions(w.ctx, { id: "u-model" }, projectId)).toThrow(AppError);
  });
});
