import { describe, expect, it } from "vitest";
import type { EvidenceDTO, UserSummary } from "@/contracts/domain";
import { computeStanding, evidenceForSkill } from "./standing";

const person = (id: string): UserSummary => ({
  id,
  handle: id,
  name: id,
  avatarUrl: null,
  primaryRole: "art_director",
  headline: null,
  location: null,
  isSeed: false,
});

const ev = (id: string, over: Partial<EvidenceDTO>): EvidenceDTO => ({
  id,
  user: person("u1"),
  kind: "approved_version",
  role: "designer",
  skills: ["colour_direction"],
  project: { id: "p1", title: "P1", visibility: "public" },
  brief: null,
  version: null,
  verifier: person("ad1"),
  verifierRole: "art_director",
  verifierOrg: null,
  statement: "",
  criteriaScores: [],
  weight: 1,
  redacted: false,
  createdAt: "2026-12-01T10:00:00.000Z",
  isSeed: false,
  ...over,
});

describe("computeStanding", () => {
  it("counts items, distinct projects and distinct verifiers", () => {
    const s = computeStanding([
      ev("e1", {}),
      ev("e2", { project: { id: "p2", title: "P2", visibility: "public" }, verifier: person("ad2") }),
      ev("e3", { verifier: person("ad1") }),
    ]);
    expect(s).toEqual({ items: 3, projects: 2, reviewers: 2, houses: 0, schools: 0 });
  });

  it("never inflates: hidden (private) projects add at most one project", () => {
    const hidden = { project: null, verifier: null, redacted: true };
    const s = computeStanding([ev("e1", hidden), ev("e2", hidden), ev("e3", hidden)]);
    expect(s.projects).toBe(1);
    expect(s.items).toBe(3);
  });

  it("counts verifying houses and schools separately", () => {
    const tola = { id: "h1", slug: "tola", name: "TOLA", logoUrl: null, city: null, isSeed: true, kind: "house" as const };
    const school = { id: "s1", slug: "ustaxona", name: "Ustaxona", logoUrl: null, city: null, isSeed: true, kind: "education" as const };
    const s = computeStanding([ev("e1", { verifierOrg: tola }), ev("e2", { verifierOrg: tola }), ev("e3", { verifierOrg: school })]);
    expect(s.houses).toBe(1);
    expect(s.schools).toBe(1);
  });

  it("ignores evidence without a verifier when counting reviewers", () => {
    expect(computeStanding([ev("e1", { verifier: null })]).reviewers).toBe(0);
  });

  it("is empty for no evidence", () => {
    expect(computeStanding([])).toEqual({ items: 0, projects: 0, reviewers: 0, houses: 0, schools: 0 });
  });
});

describe("evidenceForSkill", () => {
  it("filters by skill and sorts newest first", () => {
    const list = evidenceForSkill(
      [
        ev("old", { createdAt: "2026-10-01T00:00:00.000Z" }),
        ev("other", { skills: ["critique"], createdAt: "2026-12-05T00:00:00.000Z" }),
        ev("new", { createdAt: "2026-12-02T00:00:00.000Z" }),
      ],
      "colour_direction",
    );
    expect(list.map((e) => e.id)).toEqual(["new", "old"]);
  });
});
