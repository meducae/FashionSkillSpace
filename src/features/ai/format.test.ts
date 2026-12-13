import { describe, expect, it } from "vitest";
import { describePatch, groupEntries, parseDropReason, parseStepDetail } from "./format";

describe("parseStepDetail", () => {
  it("reads JSON params and ignores anything else", () => {
    expect(parseStepDetail('{"count":3,"effort":"low","bad":{"x":1}}')).toEqual({ count: 3, effort: "low" });
    expect(parseStepDetail("4 views, 1024px")).toEqual({});
    expect(parseStepDetail(undefined)).toEqual({});
    expect(parseStepDetail("[1,2]")).toEqual({});
  });
});

describe("parseDropReason", () => {
  it("splits code and reference, hides schema internals, maps unknown codes to other", () => {
    expect(parseDropReason("unknown_part:p7-pocket")).toEqual({ code: "unknown_part", ref: "p7-pocket" });
    expect(parseDropReason("dependency_cycle:t1→t3")).toEqual({ code: "dependency_cycle", ref: "t1→t3" });
    expect(parseDropReason("patch_noop")).toEqual({ code: "patch_noop", ref: "" });
    expect(parseDropReason("schema_item_invalid:patch.0.set.color: Invalid")).toEqual({ code: "schema_item_invalid", ref: "" });
    expect(parseDropReason("brand_new_code:x")).toEqual({ code: "other", ref: "brand_new_code:x" });
  });
});

describe("describePatch", () => {
  it("turns ops into display entries grouped by target", () => {
    const entries = describePatch(
      [
        { op: "set_part", partId: "p1-lining", set: { material: "silk-satin", color: "#6B4F3A", sheen: 0.55 } },
        { op: "clear_part", partId: "p0-shell", fields: ["roughness"] },
        { op: "set_presentation", set: { environment: "daylight", mannequin: false } },
        { op: "set_accessory_visible", accessoryId: "acc-bag", visible: true },
        { op: "set_part", partId: "p1-lining", set: { pattern: { scale: 1.234, rotation: 44.6, offset: [0, 0] } } },
      ],
      (id) => (id === "silk-satin" ? "Silk satin" : id),
    );
    expect(entries).toEqual([
      { kind: "part", partId: "p1-lining", field: "fabric", value: "Silk satin", fabricId: "silk-satin" },
      { kind: "part", partId: "p1-lining", field: "color", value: "#6b4f3a", swatch: "#6b4f3a" },
      { kind: "part", partId: "p1-lining", field: "sheen", value: "55%" },
      { kind: "clear", partId: "p0-shell", fields: ["roughness"] },
      { kind: "presentation", field: "environment", value: "daylight" },
      { kind: "presentation", field: "mannequin", value: "false" },
      { kind: "accessory", accessoryId: "acc-bag", value: "true" },
      { kind: "part", partId: "p1-lining", field: "pattern", scale: 1.23, rotation: 45 },
    ]);
    expect(groupEntries(entries).map((g) => [g.key, g.entries.length])).toEqual([
      ["part:p1-lining", 4],
      ["part:p0-shell", 1],
      ["presentation:", 2],
      ["accessory:acc-bag", 1],
    ]);
  });
});
