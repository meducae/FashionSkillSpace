import { describe, expect, it } from "vitest";
import type { AlternativeSummary, UserSummary, VersionSummary } from "@/contracts/domain";
import { defaultCompareBase, layoutTimeline, orderPair } from "./lanes";

const user: UserSummary = {
  id: "u1",
  handle: "aziz",
  name: "Aziz",
  avatarUrl: null,
  primaryRole: "designer",
  headline: null,
  location: null,
  isSeed: true,
};

function alt(id: string, kind: AlternativeSummary["kind"], extra: Partial<AlternativeSummary> = {}): AlternativeSummary {
  return {
    id,
    name: id,
    kind,
    status: "open",
    headVersionId: null,
    forkedFromVersionId: null,
    createdBy: user,
    createdAt: `2026-12-0${kind === "main" ? 1 : 2}T00:00:00.000Z`,
    ...extra,
  };
}

function ver(id: string, number: number, alternativeId: string, extra: Partial<VersionSummary> = {}): VersionSummary {
  return {
    id,
    designId: "d1",
    alternativeId,
    number,
    hash: id.padEnd(64, "0"),
    stateHash: id.padEnd(64, "1"),
    note: "",
    author: user,
    credits: [],
    origin: "manual",
    aiRunId: null,
    restoredFromVersionId: null,
    adoptedFromVersionId: null,
    parentId: null,
    previews: [],
    approved: false,
    createdAt: `2026-12-10T0${number}:00:00.000Z`,
    ...extra,
  };
}

describe("layoutTimeline", () => {
  const alternatives = [
    alt("alt-colour", "colourway", { forkedFromVersionId: "v2", headVersionId: "v4" }),
    alt("main", "main", { headVersionId: "v5" }),
    alt("alt-old", "fabrication", { status: "archived", forkedFromVersionId: "v1" }),
  ];
  const versions = [
    ver("v1", 1, "main"),
    ver("v2", 2, "main", { parentId: "v1" }),
    ver("v3", 3, "alt-colour", { parentId: "v2" }),
    ver("v4", 4, "alt-colour", { parentId: "v3" }),
    ver("v5", 5, "main", { parentId: "v2", origin: "adopt", adoptedFromVersionId: "v4" }),
  ];

  it("puts the Line first, hides archived alternatives by default, and shares one column grid", () => {
    const layout = layoutTimeline(alternatives, versions);
    expect(layout.lanes.map((l) => l.alternative.id)).toEqual(["main", "alt-colour"]);
    expect(layout.columns).toEqual(["v1", "v2", "v3", "v4", "v5"]);
    expect(layout.lanes[1]!.versions.map((v) => layout.columnOf.get(v.id))).toEqual([2, 3]);
    expect(layout.laneOf.get("v5")).toBe(0);
    expect(layout.lanes[0]!.head?.id).toBe("v5");
  });

  it("links forks and adoptions", () => {
    const layout = layoutTimeline(alternatives, versions);
    expect(layout.links).toEqual([
      { kind: "fork", from: "v2", to: "v3" },
      { kind: "adopt", from: "v4", to: "v5" },
    ]);
  });

  it("an alternative without versions still gets a lane and a fork link", () => {
    const layout = layoutTimeline(alternatives, versions, { includeArchived: true });
    expect(layout.lanes.map((l) => l.alternative.id)).toEqual(["main", "alt-colour", "alt-old"]);
    expect(layout.links).toContainEqual({ kind: "fork", from: "v1", to: "lane:alt-old" });
  });

  it("default compare base: parent, else fork point, else none", () => {
    const { byId } = layoutTimeline(alternatives, versions);
    expect(defaultCompareBase(byId.get("v4")!, byId, alternatives)?.id).toBe("v3");
    expect(defaultCompareBase(ver("v6", 6, "alt-colour"), byId, alternatives)?.id).toBe("v2");
    expect(defaultCompareBase(byId.get("v1")!, byId, alternatives)).toBeNull();
  });

  it("orders a selected pair chronologically", () => {
    const [a, b] = orderPair(versions[4]!, versions[1]!);
    expect([a.id, b.id]).toEqual(["v2", "v5"]);
  });
});
