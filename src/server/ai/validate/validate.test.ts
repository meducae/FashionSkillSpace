import { describe, expect, it } from "vitest";
import { changeNoteSchema, creativeReviewSchema, talentMatchSchema, type CreativeReview, type ProjectPlan } from "@/contracts/ai";
import type { DesignState } from "@/contracts/design-state";
import { createInitialState } from "@/lib/design-state";
import { parseStructuredOutput } from "../structured";
import { AiError } from "../errors";
import { validateCreativeReview, type CreativeReviewRefs } from "./creative-review";
import { validateProjectPlan } from "./project-plan";
import { validateTalentMatch } from "./talent-match";

const HASH = "a".repeat(64);

const baseState: DesignState = {
  ...createInitialState({ assetId: "dress-column", blobHash: HASH }),
  parts: { "p0-shell": { material: "wool-crepe", color: "#2b2b2b" } },
  accessories: [
    {
      id: "acc-bag",
      assetId: "bag-tote",
      blobHash: HASH,
      transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 },
      parts: {},
      visible: true,
    },
  ],
};

const refs: CreativeReviewRefs = {
  partIds: new Set(["p0-shell", "p1-lining", "p2-collar"]),
  fabricIds: new Set(["wool-crepe", "silk-satin", "linen-plain"]),
  accessoryIds: new Set(["acc-bag"]),
  criterionIds: new Set(["colour_harmony", "brand_alignment", "c-craft"]),
  baseState,
};

function review(partial: Partial<CreativeReview>): CreativeReview {
  return { summary: "s", scores: [], observations: [], proposals: [], outOfScope: [], ...partial };
}

const proposal = (id: string, patch: CreativeReview["proposals"][number]["patch"]) => ({
  id,
  title: id,
  rationale: "r",
  expectedEffect: "e",
  patch,
});

describe("validateCreativeReview", () => {
  it("proposes the dress form only when the engine fits it to this garment (QA-040)", () => {
    const withForm = review({
      proposals: [
        proposal("form", [{ op: "set_presentation", set: { mannequin: true } }]),
        proposal("light", [{ op: "set_presentation", set: { environment: "studio" } }]),
      ],
    });
    for (const dressFormFits of [undefined, null, false]) {
      const r = validateCreativeReview(withForm, { ...refs, dressFormFits });
      expect(r.output.proposals.map((x) => x.id)).toEqual(["light"]);
      expect(r.dropped).toEqual([{ path: "proposals[0]", reason: "dress_form_unfitted" }]);
    }
    const fits = validateCreativeReview(withForm, { ...refs, dressFormFits: true });
    expect(fits.output.proposals.map((x) => x.id)).toEqual(["form", "light"]);
  });

  it("keeps grounded items and computes the preview state for proposals", () => {
    const r = validateCreativeReview(
      review({
        scores: [{ criterionId: "c-craft", label: "Craft", score: 4, rationale: "x" }],
        observations: [
          { id: "o1", kind: "issue", title: "t", detail: "d", partId: "p1-lining", view: "back", severity: "low" },
          { id: "o2", kind: "strength", title: "t", detail: "d", partId: null, view: null, severity: null },
        ],
        proposals: [proposal("pr1", [{ op: "set_part", partId: "p1-lining", set: { material: "silk-satin", color: "#6b4f3a" } }])],
      }),
      refs,
    );
    expect(r.dropped).toEqual([]);
    expect(r.output.observations).toHaveLength(2);
    expect(r.proposals[0].changedPartIds).toEqual(["p1-lining"]);
    expect(r.proposals[0].state.parts["p1-lining"]).toEqual({ material: "silk-satin", color: "#6b4f3a" });
    expect(r.proposals[0].state.parts["p0-shell"]).toEqual(baseState.parts["p0-shell"]);
  });

  it("drops unknown criteria, unknown parts, duplicates — and says why", () => {
    const r = validateCreativeReview(
      review({
        scores: [
          { criterionId: "colour_harmony", label: "a", score: 3, rationale: "x" },
          { criterionId: "colour_harmony", label: "b", score: 5, rationale: "x" },
          { criterionId: "made_up", label: "c", score: 2, rationale: "x" },
        ],
        observations: [
          { id: "o1", kind: "issue", title: "Pocket flap", detail: "d", partId: "p9-pocket", view: null, severity: "high" },
          { id: "o2", kind: "question", title: "t", detail: "d", partId: null, view: null, severity: null },
          { id: "o2", kind: "question", title: "t", detail: "d", partId: null, view: null, severity: null },
        ],
      }),
      refs,
    );
    expect(r.output.scores.map((s) => s.label)).toEqual(["a"]);
    expect(r.output.observations.map((o) => o.id)).toEqual(["o2"]);
    expect(r.dropped).toEqual([
      { path: "scores[1]", reason: "duplicate:colour_harmony" },
      { path: "scores[2]", reason: "unknown_criterion:made_up" },
      { path: "observations[0]", reason: "unknown_part:p9-pocket" },
      { path: "observations[2]", reason: "duplicate:o2" },
    ]);
  });

  it("drops proposals with unknown parts/fabrics/accessories, camera moves, no-ops and invalid states", () => {
    const r = validateCreativeReview(
      review({
        proposals: [
          proposal("a", [{ op: "set_part", partId: "p9-pocket", set: { color: "#000000" } }]),
          proposal("b", [{ op: "set_part", partId: "p1-lining", set: { material: "unobtainium" } }]),
          proposal("c", [{ op: "set_accessory_visible", accessoryId: "acc-hat", visible: false }]),
          proposal("d", [{ op: "set_presentation", set: { camera: { position: [0, 1, 2], target: [0, 1, 0], fov: 30 } } }]),
          proposal("e", [{ op: "set_part", partId: "p0-shell", set: { color: "#2b2b2b" } }]),
          proposal("f", [{ op: "set_accessory_visible", accessoryId: "acc-bag", visible: false }]),
        ],
      }),
      refs,
    );
    expect(r.output.proposals.map((p) => p.id)).toEqual(["f"]);
    expect(r.dropped.map((d) => d.reason)).toEqual([
      "unknown_part:p9-pocket",
      "unknown_fabric:unobtainium",
      "unknown_accessory:acc-hat",
      "unsupported_field:camera",
      "patch_noop",
    ]);
  });
});

describe("parseStructuredOutput (salvage)", () => {
  it("drops only the malformed proposal and keeps the rest of the review", () => {
    const answer = {
      summary: "ok",
      scores: [],
      observations: [],
      proposals: [
        { id: "good", title: "t", rationale: "r", expectedEffect: "e", patch: [{ op: "set_part", partId: "p1", set: { color: "#112233", material: null, roughness: null, metalness: null, sheen: null, sheenColor: null, sheenRoughness: null, pattern: null, visible: null } }] },
        { id: "bad", title: "t", rationale: "r", expectedEffect: "e", patch: [{ op: "set_part", partId: "p1", set: { color: "red" } }] },
      ],
      outOfScope: [],
    };
    const { output, dropped } = parseStructuredOutput(JSON.stringify(answer), creativeReviewSchema, {
      scores: true,
      observations: true,
      proposals: true,
    });
    expect(output.proposals.map((p) => p.id)).toEqual(["good"]);
    expect(output.proposals[0].patch[0]).toEqual({ op: "set_part", partId: "p1", set: { color: "#112233" } });
    expect(dropped).toHaveLength(1);
    expect(dropped[0].path).toBe("proposals[1]");
    expect(dropped[0].reason).toMatch(/^schema_item_invalid:/);
  });

  it("salvages nested arrays (talent reasons) before judging the item", () => {
    const answer = {
      method: "m",
      recommendations: [
        { userId: "u1", fit: "strong", summary: "s", gaps: [], reasons: [{ claim: "c", evidenceIds: ["e1"] }, { claim: "uncited", evidenceIds: [] }] },
      ],
    };
    const { output, dropped } = parseStructuredOutput(JSON.stringify(answer), talentMatchSchema, { recommendations: { reasons: true } });
    expect(output.recommendations[0].reasons).toEqual([{ claim: "c", evidenceIds: ["e1"] }]);
    expect(dropped.map((d) => d.path)).toEqual(["recommendations[0].reasons[1]"]);
  });

  it("throws schema_invalid for non-JSON and for structurally wrong answers", () => {
    const notJson = (() => {
      try {
        parseStructuredOutput("Looks great!", creativeReviewSchema);
      } catch (e) {
        return e;
      }
    })();
    expect(notJson).toBeInstanceOf(AiError);
    expect((notJson as AiError).code).toBe("schema_invalid");
    expect(() => parseStructuredOutput(JSON.stringify({ summary: 3 }), creativeReviewSchema)).toThrow(AiError);
  });

  it("accepts a fenced answer defensively", () => {
    const { output } = parseStructuredOutput('```json\n{"note":"Shell to silk."}\n```', changeNoteSchema);
    expect(output).toEqual({ note: "Shell to silk." });
  });
});

const plan = (patch: Partial<ProjectPlan>): ProjectPlan => ({
  title: "t",
  summary: "s",
  roles: [{ role: "designer", count: 1, responsibility: "r", why: "w" }],
  milestones: [
    { key: "m1", title: "Research", dueInDays: 5, deliverables: [] },
    { key: "m2", title: "Build", dueInDays: 12, deliverables: [] },
  ],
  tasks: [
    { key: "t1", title: "a", description: "d", role: "designer", milestoneKey: "m1", dependsOn: [] },
    { key: "t2", title: "b", description: "d", role: "designer", milestoneKey: "m2", dependsOn: ["t1"] },
  ],
  evaluationCriteria: [
    { key: "c1", name: "Brand fit", description: "d", weight: 50 },
    { key: "c2", name: "Craft", description: "d", weight: 50 },
  ],
  deliverables: [],
  risks: [],
  questionsForBrand: [],
  ...patch,
});

describe("validateProjectPlan", () => {
  it("passes a clean plan unchanged", () => {
    const { output, dropped } = validateProjectPlan(plan({}));
    expect(dropped).toEqual([]);
    expect(output).toEqual(plan({}));
  });

  it("removes unknown/self deps, breaks cycles, drops tasks on unknown milestones, normalises weights", () => {
    const { output, dropped } = validateProjectPlan(
      plan({
        tasks: [
          { key: "t1", title: "a", description: "d", role: "designer", milestoneKey: "m1", dependsOn: ["t3", "t1", "ghost"] },
          { key: "t2", title: "b", description: "d", role: "designer", milestoneKey: "m2", dependsOn: ["t1"] },
          { key: "t3", title: "c", description: "d", role: "designer", milestoneKey: "m2", dependsOn: ["t2"] },
          { key: "t4", title: "x", description: "d", role: "designer", milestoneKey: "m9", dependsOn: [] },
        ],
        evaluationCriteria: [
          { key: "c1", name: "a", description: "d", weight: 30 },
          { key: "c2", name: "b", description: "d", weight: 30 },
          { key: "c3", name: "c", description: "d", weight: 30 },
        ],
      }),
    );
    expect(output.tasks.map((t) => [t.key, t.dependsOn])).toEqual([
      ["t1", []],
      ["t2", ["t1"]],
      ["t3", ["t2"]],
    ]);
    expect(output.evaluationCriteria.map((c) => c.weight)).toEqual([34, 33, 33]);
    expect(dropped.map((d) => d.reason)).toEqual([
      "unknown_milestone:m9",
      "dependency_self:t1→t1",
      "unknown_dependency:t1→ghost",
      "dependency_cycle:t1→t3",
      "weights_normalised:90",
    ]);
  });

  it("rejects a plan with nothing usable", () => {
    expect(() =>
      validateProjectPlan(
        plan({ tasks: [{ key: "t1", title: "a", description: "d", role: "designer", milestoneKey: "nope", dependsOn: [] }] }),
      ),
    ).toThrow(AiError);
  });
});

describe("validateTalentMatch", () => {
  const evidenceByCandidate = new Map([
    ["u1", new Set(["e1", "e2"])],
    ["u2", new Set(["e3"])],
  ]);

  it("drops strangers, foreign evidence and reasonless recommendations; orders by fit band", () => {
    const { output, dropped } = validateTalentMatch(
      {
        method: "m",
        recommendations: [
          { userId: "u2", fit: "partial", summary: "s", gaps: [], reasons: [{ claim: "c", evidenceIds: ["e3", "e3"] }] },
          { userId: "u9", fit: "strong", summary: "s", gaps: [], reasons: [{ claim: "c", evidenceIds: ["e1"] }] },
          {
            userId: "u1",
            fit: "strong",
            summary: "s",
            gaps: [],
            reasons: [
              { claim: "own", evidenceIds: ["e1"] },
              { claim: "borrowed", evidenceIds: ["e2", "e3"] },
            ],
          },
          { userId: "u2", fit: "strong", summary: "dup", gaps: [], reasons: [{ claim: "c", evidenceIds: ["e3"] }] },
        ],
      },
      { evidenceByCandidate },
    );
    expect(output.recommendations.map((r) => [r.userId, r.fit])).toEqual([
      ["u1", "strong"],
      ["u2", "partial"],
    ]);
    expect(output.recommendations[0].reasons.map((r) => r.claim)).toEqual(["own"]);
    expect(output.recommendations[1].reasons[0].evidenceIds).toEqual(["e3"]);
    expect(dropped).toEqual([
      { path: "recommendations[1]", reason: "unknown_candidate:u9" },
      { path: "recommendations[2].reasons[1]", reason: "foreign_evidence:e3" },
      { path: "recommendations[3]", reason: "duplicate:u2" },
    ]);
  });
});
