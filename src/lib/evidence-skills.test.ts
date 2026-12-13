import { describe, expect, it } from "vitest";
import type { StateChange } from "@/contracts/design-state";
import { evidenceSkills, skillsFromChanges, type EvidenceSkillContext } from "./evidence-skills";

const colour: StateChange = { scope: "part", partId: "p0-shell", field: "color", from: "#111111", to: "#6b1e2e" };
const fabric: StateChange = { scope: "part", partId: "p0-shell", field: "material", from: null, to: "silk-satin" };
const sheen: StateChange = { scope: "part", partId: "p0-shell", field: "sheen", from: null, to: 0.4 };
const base: StateChange = { scope: "base", field: "asset", from: "asset_a", to: "asset_b" };
const accessory: StateChange = { scope: "accessory", accessoryId: "acc1", field: "added", from: null, to: "asset_bag" };
const light: StateChange = { scope: "presentation", field: "environment", from: "atelier", to: "studio" };

const ctx = (over: Partial<EvidenceSkillContext>): EvidenceSkillContext => ({
  role: "designer",
  changes: [],
  briefCriteriaScored: false,
  approvedPiecesInProject: 1,
  rolesCreditedInSpan: 1,
  ...over,
});

describe("scope-aware evidence skills", () => {
  it("a colour-only change never evidences silhouette design", () => {
    expect(evidenceSkills(ctx({ changes: [colour] }))).toEqual(["colour_direction"]);
    expect(skillsFromChanges([colour]).has("silhouette_design")).toBe(false);
  });

  it("fabric changes evidence textile selection and material realism for a textile specialist", () => {
    expect(evidenceSkills(ctx({ role: "textile_specialist", changes: [fabric, sheen] }))).toEqual([
      "textile_selection",
      "material_realism",
    ]);
  });

  it("intersects with the role: a designer gets no material_realism from a fabric change", () => {
    expect(evidenceSkills(ctx({ role: "designer", changes: [fabric] }))).toEqual([]);
  });

  it("base asset replacement evidences digital garment build for a 3D artist (not silhouette)", () => {
    expect(evidenceSkills(ctx({ role: "3d_artist", changes: [base] }))).toEqual(["digital_garment_build"]);
  });

  it("accessories evidence styling; presentation evidences lighting", () => {
    expect(evidenceSkills(ctx({ role: "stylist", changes: [accessory] }))).toEqual(["styling_composition"]);
    expect(evidenceSkills(ctx({ role: "photographer", changes: [light] }))).toEqual(["presentation_lighting"]);
  });

  it("adds context skills only on top of a demonstrated skill", () => {
    const withContext = { briefCriteriaScored: true, approvedPiecesInProject: 3, rolesCreditedInSpan: 2 };
    expect(evidenceSkills(ctx({ changes: [colour], ...withContext }))).toEqual([
      "colour_direction",
      "brief_interpretation",
      "collection_coherence",
      "collaboration",
    ]);
    expect(evidenceSkills(ctx({ changes: [light], ...withContext }))).toEqual([]);
  });

  it("a model's resolved fit note evidences fit assessment (D-014); unresolved or other roles do not", () => {
    expect(evidenceSkills(ctx({ role: "model", resolvedFitNotes: 1, rolesCreditedInSpan: 2 }))).toEqual([
      "fit_assessment",
      "collaboration",
    ]);
    expect(evidenceSkills(ctx({ role: "model", resolvedFitNotes: 0 }))).toEqual([]);
    expect(evidenceSkills(ctx({ role: "designer", resolvedFitNotes: 2 }))).toEqual([]);
  });
});
