import { describe, expect, it } from "vitest";
import type { ProjectMemberDTO, UserSummary, VersionSummary } from "@/contracts/domain";
import { createInitialState } from "@/lib/design-state";
import { buildMasthead } from "./masthead";
import { colourDistance, dominantPalette } from "./palette";

const parts = [
  { id: "p0", name: "Shell", triangles: 800, baseColor: "#333333" },
  { id: "p1", name: "Lapels", triangles: 100, baseColor: "#333333" },
  { id: "p2", name: "Lining", triangles: 300, baseColor: "#cccccc" },
  { id: "p3", name: "Buttons", triangles: 10, baseColor: null },
];

describe("dominantPalette", () => {
  it("weights colours by part area, resolves fabric colours, merges near-identical shades", () => {
    const s = createInitialState({ assetId: "a", blobHash: "a".repeat(64) });
    s.parts.p0 = { color: "#6b1e2e" };
    s.parts.p1 = { color: "#6c1f2f" }; // visually the same oxblood
    s.parts.p2 = { material: "silk" };
    const pal = dominantPalette(s, parts, (id) => (id === "silk" ? "#E7D6C4" : null));
    expect(pal.map((p) => p.hex)).toEqual(["#6b1e2e", "#e7d6c4"]);
    expect(pal[0]!.share).toBeCloseTo(900 / 1200, 5);
    expect(pal[0]!.parts).toEqual(["Shell", "Lapels"]);
  });

  it("skips hidden parts and unknown colours", () => {
    const s = createInitialState({ assetId: "a", blobHash: "a".repeat(64) });
    s.parts.p2 = { visible: false };
    const pal = dominantPalette(s, parts, () => null);
    expect(pal).toHaveLength(1);
    expect(pal[0]).toMatchObject({ hex: "#333333", share: 1 });
  });

  it("distance is zero for equal colours and large for black/white", () => {
    expect(colourDistance("#123456", "#123456")).toBe(0);
    expect(colourDistance("#000000", "#ffffff")).toBeGreaterThan(700);
  });
});

const u = (id: string, name: string): UserSummary => ({
  id,
  handle: id,
  name,
  avatarUrl: null,
  primaryRole: "designer",
  headline: null,
  location: null,
  isSeed: false,
});
const users = { a: u("a", "Aziz"), d: u("d", "Dilnoza"), k: u("k", "Kamola") };
function v(n: number, approved: boolean, credits: VersionSummary["credits"]): VersionSummary {
  return {
    id: `v${n}`,
    designId: "d1",
    alternativeId: "main",
    number: n,
    hash: "h",
    stateHash: "s",
    note: `note ${n}`,
    author: users.a,
    credits,
    origin: "manual",
    aiRunId: null,
    restoredFromVersionId: null,
    adoptedFromVersionId: null,
    parentId: null,
    previews: [],
    approved,
    createdAt: `2026-12-1${n}T00:00:00.000Z`,
  };
}

describe("buildMasthead", () => {
  it("groups people by credited role, counts approved work, prefers approved highlights", () => {
    const versions = [
      v(1, true, [{ userId: "d", role: "textile_specialist", contribution: "Wool gabardine shell" }]),
      v(2, false, [{ userId: "a", role: "designer", contribution: "Oxblood shell" }, { userId: "d", role: "textile_specialist", contribution: "Silk lining" }]),
    ];
    const members: ProjectMemberDTO[] = [
      { user: users.a, roles: ["designer"], isOwner: true, joinedAt: "" },
      { user: users.d, roles: ["textile_specialist"], isOwner: false, joinedAt: "" },
      { user: users.k, roles: ["art_director"], isOwner: false, joinedAt: "" },
    ];
    const m = buildMasthead(versions, members, (id) => users[id as keyof typeof users]);
    expect(m.map((r) => r.role)).toEqual(["designer", "art_director", "textile_specialist"]);
    const textile = m.find((r) => r.role === "textile_specialist")!.people[0]!;
    expect(textile).toMatchObject({ versions: 2, approved: 1 });
    expect(textile.highlight).toMatchObject({ text: "Wool gabardine shell", approved: true });
    expect(m.find((r) => r.role === "art_director")!.people[0]!.versions).toBe(0);
  });
});
