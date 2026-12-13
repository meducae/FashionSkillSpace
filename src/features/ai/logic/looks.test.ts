import { describe, expect, it } from "vitest";
import type { DesignStatePatch } from "@/contracts/design-state";
import { effectiveLook, groupSuggestions, isLightColor, partChanges, type FabricInfo, type PartLookInput } from "./looks";

const fabrics: Record<string, FabricInfo> = {
  "silk-satin": { thumbnail: "/library/materials/silk-satin/thumb.webp", color: "#e9e1d4", tintable: true },
  "black-leather": { thumbnail: "/library/materials/black-leather/thumb.webp", color: "#151515", tintable: false },
};
const looks: Record<string, PartLookInput> = {
  lining: { override: { color: "#5a1e1e" }, authoredColor: "#222222" },
  shell: { override: null, authoredColor: "#2f3133" },
  belt: { override: null, authoredColor: null },
};

describe("effectiveLook (the engine's colour rule)", () => {
  it("override colour, then fabric default, then the authored colour", () => {
    expect(effectiveLook({ color: "#112233" }, "#000000", fabrics)).toEqual({ color: "#112233", fabricId: null });
    expect(effectiveLook({ material: "silk-satin" }, "#000000", fabrics)).toEqual({ color: "#e9e1d4", fabricId: "silk-satin" });
    expect(effectiveLook(null, "#2f3133", fabrics)).toEqual({ color: "#2f3133", fabricId: null });
    expect(effectiveLook(null, null, fabrics)).toEqual({ color: null, fabricId: null });
  });
  it("a non-tintable fabric ignores the colour override", () => {
    expect(effectiveLook({ material: "black-leather", color: "#ff0000" }, "#000000", fabrics).color).toBe("#151515");
  });
});

describe("partChanges", () => {
  it("before → after for set_part and clear_part, with the fields that visibly change", () => {
    const patch: DesignStatePatch = [
      { op: "set_part", partId: "lining", set: { material: "silk-satin", color: "#6b4f3a" } },
      { op: "clear_part", partId: "shell", fields: ["color"] },
    ];
    expect(partChanges(patch, looks, fabrics)).toEqual([
      { partId: "lining", before: { color: "#5a1e1e", fabricId: null }, after: { color: "#6b4f3a", fabricId: "silk-satin" }, fields: ["material", "color"] },
      { partId: "shell", before: { color: "#2f3133", fabricId: null }, after: { color: "#2f3133", fabricId: null }, fields: [] },
    ]);
  });
  it("clear_part returns a field to the authored look", () => {
    expect(partChanges([{ op: "clear_part", partId: "lining", fields: ["color"] }], looks, fabrics)[0].after.color).toBe("#222222");
  });
  it("skips parts the summary does not know", () => {
    expect(partChanges([{ op: "set_part", partId: "ghost", set: { color: "#000000" } }], looks, fabrics)).toEqual([]);
  });
});

describe("groupSuggestions", () => {
  const p = (id: string, patch: DesignStatePatch) => ({ id, patch });
  it("colour/fabric options on the same part become one strip; other proposals stay single, in order", () => {
    const proposals = [
      p("a", [{ op: "set_part", partId: "lining", set: { color: "#6b4f3a" } }]),
      p("b", [{ op: "set_presentation", set: { environment: "studio" } }]),
      p("c", [{ op: "set_part", partId: "lining", set: { color: "#c8b8a0" } }]),
      p("d", [{ op: "set_part", partId: "lining", set: { material: "silk-satin" } }]),
      p("e", [
        { op: "set_part", partId: "shell", set: { color: "#111111" } },
        { op: "set_part", partId: "belt", set: { color: "#222222" } },
      ]),
      p("f", [{ op: "set_part", partId: "shell", set: { roughness: 0.4 } }]),
    ];
    const groups = groupSuggestions(proposals, looks, fabrics);
    expect(groups.map((g) => [g.key, g.varies, g.proposals.map((x) => x.id)])).toEqual([
      ["part:lining", "look", ["a", "c", "d"]],
      ["single:b", null, ["b"]],
      ["single:e", null, ["e"]],
      ["single:f", null, ["f"]],
    ]);
  });
  it("a group of colour-only options varies colour", () => {
    const groups = groupSuggestions(
      [p("a", [{ op: "set_part", partId: "lining", set: { color: "#6b4f3a" } }]), p("b", [{ op: "set_part", partId: "lining", set: { color: "#111111" } }])],
      looks,
      fabrics,
    );
    expect(groups[0].varies).toBe("color");
  });
});

describe("isLightColor", () => {
  it("separates light and dark swatches", () => {
    expect(isLightColor("#e9e1d4")).toBe(true);
    expect(isLightColor("#151515")).toBe(false);
    expect(isLightColor(null)).toBe(true);
  });
});
