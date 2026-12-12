/** D-012 / D-014 evidence through the real services: sign-off → evidence → scores. */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Criterion } from "@/contracts/domain";
import { evidence } from "../db/schema";
import { AppError } from "../errors";
import { createWorld, withParts, type World } from "../test/world";
import { createBriefDraft, decideSubmission, publishBrief, submitToBrief } from "./briefs";
import { createNote, decideReview, requestReview, setNoteResolved } from "./collab";
import { loadWeights, skillScoresFor } from "./evidence";
import { SCORING } from "./scoring";
import { createVersion } from "./versions";

const CRITERIA: Criterion[] = [
  { id: "c-a", name: "Brand fit", description: "", weight: 50 },
  { id: "c-b", name: "Colour", description: "", weight: 50 },
];

describe("evidence from verifiable events", () => {
  let w: World;
  beforeEach(async () => {
    w = await createWorld();
    for (const [id, role] of [
      ["u-des", "designer"],
      ["u-tex", "textile_specialist"],
      ["u-model", "model"],
      ["u-ad", "art_director"],
      ["u-house", "art_director"],
      ["u-rep", "brand_rep"],
    ] as const)
      w.person(id, role);
    w.house("h-house", ["u-house", "u-rep"]);
  });
  afterEach(() => w.cleanup());

  async function briefProject() {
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
    const projectId = w.project("u-des", { briefId, visibility: "brief" });
    w.member(projectId, "u-tex", ["textile_specialist"]);
    w.member(projectId, "u-model", ["model"]);
    w.member(projectId, "u-ad", ["art_director"]);
    w.member(projectId, "u-house", ["art_director"]);
    return { briefId, projectId };
  }

  it("records scope-aware skills only for what each contributor changed (D-012) and fit notes (D-014)", async () => {
    const { projectId } = await briefProject();
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    w.advance();
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#7a2e2a" } }),
      note: "Colour",
      origin: "manual",
    });
    w.advance();
    const fit = createNote(w.ctx, { id: "u-model" }, { designId, kind: "fit", body: "Waist sits high", anchor: null, versionId: v2.id, parentId: null });
    w.advance();
    const v3 = await createVersion(w.ctx, { id: "u-tex" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v2.id,
      state: withParts(w.initialState(), { "p0-shell": { color: "#7a2e2a", roughness: 0.6, sheen: 0.3 } }),
      note: "Finish",
      origin: "manual",
    });
    setNoteResolved(w.ctx, { id: "u-des" }, fit.id, true);
    w.advance();
    const review = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v3.id, baseVersionId: null, title: "Line", message: "", reviewerIds: ["u-house"] });
    expect(review.criteria.map((c) => c.id)).toEqual(["c-a", "c-b"]);
    // An approval must score every criterion.
    expect(() =>
      decideReview(w.ctx, { id: "u-house" }, review.id, { decision: "approve", criteriaScores: [{ criterionId: "c-a", score: 4, note: "" }], summary: "ok" }),
    ).toThrow(AppError);
    w.advance();
    const { evidenceIds } = decideReview(w.ctx, { id: "u-house" }, review.id, {
      decision: "approve",
      criteriaScores: [
        { criterionId: "c-a", score: 4, note: "" },
        { criterionId: "c-b", score: 4, note: "" },
      ],
      summary: "Reads as the house.",
    });
    const rows = w.db.select().from(evidence).all().filter((e) => evidenceIds.includes(e.id));
    const byUser = Object.fromEntries(rows.map((r) => [`${r.userId}:${r.kind}`, r]));
    // The designer changed colour only: colour direction (+ context skills), never silhouette.
    expect(byUser["u-des:approved_version"].skills).toEqual(["colour_direction", "brief_interpretation", "collaboration"]);
    // The textile specialist changed the finish: material realism (+ collaboration).
    expect(byUser["u-tex:approved_version"].skills).toEqual(["material_realism", "collaboration"]);
    // The model's resolved fit note inside the span is demonstrated fit assessment (D-014).
    expect(byUser["u-model:approved_version"].skills).toContain("fit_assessment");
    // House reviewer → top credibility; the reviewer's own critique is recorded at low weight.
    expect(byUser["u-des:approved_version"].credibility).toBe(SCORING.credibility.house);
    // The approver's critique carries critique only — never art direction from their own decision.
    expect(byUser["u-house:review_given"].skills).toEqual(["critique"]);
    const weights = loadWeights(w.db, rows, w.ctx.now());
    expect(weights.get(byUser["u-house:review_given"].id)!).toBeLessThan(weights.get(byUser["u-des:approved_version"].id)! * 0.2);
    // Scores exist only from this evidence.
    const scores = skillScoresFor(w.db, ["u-des"], w.ctx.now()).get("u-des")!;
    expect(scores.find((s) => s.skillId === "colour_direction")?.evidenceCount).toBe(1);
    expect(scores.find((s) => s.skillId === "silhouette_design")).toBeUndefined();
  });

  it("never lets people verify themselves", async () => {
    const { projectId } = await briefProject();
    const { designId } = await w.design(projectId, "u-des");
    const v = w.db.$client.prepare("SELECT id FROM versions WHERE design_id = ?").get(designId) as { id: string };
    expect(() =>
      requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v.id, baseVersionId: null, title: "x", message: "", reviewerIds: ["u-des"] }),
    ).toThrow(/own request/);
    // Someone who both requests and decides sign-offs (designer + art director) still cannot approve their own request.
    w.person("u-both", "designer");
    w.member(projectId, "u-both", ["designer", "art_director"]);
    const r = requestReview(w.ctx, { id: "u-both" }, { designId, versionId: v.id, baseVersionId: null, title: "x", message: "", reviewerIds: ["u-house"] });
    try {
      decideReview(w.ctx, { id: "u-both" }, r.id, { decision: "approve", criteriaScores: [], summary: "self" });
      throw new Error("expected refusal");
    } catch (err) {
      expect((err as AppError).code).toBe("review_self_approval");
    }
  });

  it("a house selection evidences the team and confirms the reviewer's critique", async () => {
    const { briefId, projectId } = await briefProject();
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#123456" } }),
      note: "Colour",
      origin: "manual",
    });
    const r = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "x", message: "", reviewerIds: ["u-ad"] });
    decideReview(w.ctx, { id: "u-ad" }, r.id, {
      decision: "approve",
      criteriaScores: [
        { criterionId: "c-a", score: 3, note: "" },
        { criterionId: "c-b", score: 5, note: "" },
      ],
      summary: "ok",
    });
    const critique = w.db.select().from(evidence).where(eq(evidence.kind, "review_given")).get()!;
    const before = loadWeights(w.db, [critique], w.ctx.now()).get(critique.id)!;
    const sub = submitToBrief(w.ctx, { id: "u-des" }, briefId, { projectId, statement: "Our dress", versionIds: [v2.id] });
    const { evidenceIds } = decideSubmission(w.ctx, { id: "u-rep" }, sub.id, { status: "selected", feedback: "Yes." });
    expect(evidenceIds.length).toBeGreaterThan(0);
    const selection = w.db.select().from(evidence).where(eq(evidence.kind, "brief_selection")).all();
    expect(selection.find((e) => e.userId === "u-des")?.skills).toEqual(expect.arrayContaining(["colour_direction", "brief_interpretation"]));
    expect(selection.find((e) => e.userId === "u-ad")?.skills).toContain("art_direction");
    const after = loadWeights(w.db, [critique], w.ctx.now()).get(critique.id)!;
    expect(after).toBeCloseTo(before / SCORING.critiqueUnconfirmed, 3);
  });
});
