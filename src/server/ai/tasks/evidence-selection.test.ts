import { describe, expect, it } from "vitest";
import { byStrengthThenRecency, selectEvidence, type WeighedEvidence } from "./evidence-selection";

const e = (id: string, weight: number, createdAt: string, skills: string[] = ["colour"]): WeighedEvidence => ({ id, weight, createdAt, skills });

describe("talent evidence selection (§16 C4)", () => {
  it("orders strongest first, then newest, then by id", () => {
    const items = [
      e("graduation", 0.42, "2026-06-01"),
      e("house-approval-old", 0.9, "2026-03-01"),
      e("house-approval-today", 0.9, "2026-12-13"),
      e("tie-b", 0.5, "2026-05-05"),
      e("tie-a", 0.5, "2026-05-05"),
    ];
    expect([...items].sort(byStrengthThenRecency).map((x) => x.id)).toEqual([
      "house-approval-today",
      "house-approval-old",
      "tie-a",
      "tie-b",
      "graduation",
    ]);
  });

  it("keeps the strongest per skill so one skill cannot crowd out the others", () => {
    const items = [
      e("c1", 0.9, "2026-01-01", ["colour"]),
      e("c2", 0.8, "2026-01-01", ["colour"]),
      e("c3", 0.7, "2026-01-01", ["colour"]),
      e("c4", 0.6, "2026-01-01", ["colour"]), // 4th colour item: dropped at perSkill = 3
      e("s1", 0.3, "2026-01-01", ["silhouette"]), // weak, but the only silhouette proof: kept
      e("both", 0.65, "2026-01-01", ["colour", "silhouette"]), // colour is full, silhouette has room: kept
      e("none", 0.2, "2026-01-01", []),
    ];
    expect(selectEvidence(items, 3, 12).map((x) => x.id)).toEqual(["c1", "c2", "c3", "both", "s1", "none"]);
  });

  it("never exceeds the overall cap and keeps the order", () => {
    const items = Array.from({ length: 20 }, (_, i) => e(`x${i}`, 1 - i / 100, "2026-01-01", [`skill${i}`]));
    const picked = selectEvidence(items, 3, 12);
    expect(picked).toHaveLength(12);
    expect(picked.map((x) => x.id)).toEqual(items.slice(0, 12).map((x) => x.id));
  });
});
