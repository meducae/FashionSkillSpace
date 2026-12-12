import { describe, expect, it } from "vitest";
import { CAPABILITIES, ROLE_CAPABILITIES, type ProjectRole } from "@/contracts/roles";
import { can, canViewBrief, canViewProject, projectCapabilities, type ProjectFacts, type Subject } from "./authz";

const subject = (id: string, brandIds: string[] = []): Subject => ({ id, brandIds });
const project = (p: Partial<ProjectFacts> = {}): ProjectFacts => ({
  id: "p",
  visibility: "private",
  status: "active",
  ownerId: "owner",
  briefId: null,
  briefBrandId: null,
  memberRoles: null,
  ...p,
});

describe("authz matrix", () => {
  const visibilities = ["private", "brief", "public"] as const;

  it("project visibility: private → members, brief → members + the brief's house, public → everyone", () => {
    const expectations: Record<(typeof visibilities)[number], Record<string, boolean>> = {
      private: { anonymous: false, outsider: false, houseMember: false, otherHouse: false, member: true, owner: true },
      brief: { anonymous: false, outsider: false, houseMember: true, otherHouse: false, member: true, owner: true },
      public: { anonymous: true, outsider: true, houseMember: true, otherHouse: true, member: true, owner: true },
    };
    for (const visibility of visibilities) {
      const facts = (roles: ProjectRole[] | null) => project({ visibility, briefId: "b", briefBrandId: "house", memberRoles: roles });
      const cases: Record<string, [Subject | null, ProjectFacts]> = {
        anonymous: [null, facts(null)],
        outsider: [subject("x"), facts(null)],
        houseMember: [subject("h", ["house"]), facts(null)],
        otherHouse: [subject("o", ["other"]), facts(null)],
        member: [subject("m"), facts(["model"])],
        owner: [subject("owner"), facts(["designer"])],
      };
      for (const [who, [s, f]] of Object.entries(cases)) expect(canViewProject(s, f), `${visibility}/${who}`).toBe(expectations[visibility][who]);
    }
  });

  it("members get exactly their roles' capabilities (house capabilities never come from a project role)", () => {
    for (const role of Object.keys(ROLE_CAPABILITIES) as ProjectRole[]) {
      const caps = projectCapabilities(subject("m"), project({ memberRoles: [role] }));
      for (const cap of CAPABILITIES) {
        const expected = ROLE_CAPABILITIES[role].includes(cap) && !["brief.manage", "submission.decide", "talent.search"].includes(cap);
        expect(caps.includes(cap), `${role} → ${cap}`).toBe(expected);
      }
    }
  });

  it("non-members who can see a project only view it; owners add management", () => {
    expect(projectCapabilities(subject("x"), project({ visibility: "public" }))).toEqual(["project.view"]);
    expect(projectCapabilities(null, project({ visibility: "public" }))).toEqual(["project.view"]);
    expect(projectCapabilities(subject("x"), project())).toEqual([]);
    const owner = projectCapabilities(subject("owner"), project({ memberRoles: ["model"] }));
    expect(owner).toEqual(expect.arrayContaining(["project.manage", "member.manage", "design.create", "note.fit"]));
    expect(owner).not.toContain("design.version");
  });

  it("archived projects are read-only", () => {
    const caps = projectCapabilities(subject("owner"), project({ status: "archived", memberRoles: ["designer"] }));
    expect(caps.sort()).toEqual(["project.manage", "project.view"]);
  });

  it("house capabilities require membership of that house", () => {
    expect(can(subject("r", ["h1"]), "brief.manage", { kind: "brand", brandId: "h1" })).toBe(true);
    expect(can(subject("r", ["h1"]), "brief.manage", { kind: "brand", brandId: "h2" })).toBe(false);
    expect(can(subject("r", ["h1"]), "design.edit", { kind: "brand", brandId: "h1" })).toBe(false);
    expect(can(null, "submission.decide", { kind: "brand", brandId: "h1" })).toBe(false);
    expect(can(subject("r", ["h1"]), "talent.search", { kind: "platform" })).toBe(true);
    expect(can(subject("r"), "talent.search", { kind: "platform" })).toBe(false);
    // A brand_rep project role does not grant house powers.
    expect(can(subject("m"), "submission.decide", { kind: "project", project: project({ memberRoles: ["brand_rep"] }) })).toBe(false);
  });

  it("draft briefs are visible to their house only", () => {
    expect(canViewBrief(null, { brandId: "h", status: "draft" })).toBe(false);
    expect(canViewBrief(subject("x", ["other"]), { brandId: "h", status: "draft" })).toBe(false);
    expect(canViewBrief(subject("x", ["h"]), { brandId: "h", status: "draft" })).toBe(true);
    for (const status of ["open", "reviewing", "closed"] as const) expect(canViewBrief(null, { brandId: "h", status })).toBe(true);
  });
});
