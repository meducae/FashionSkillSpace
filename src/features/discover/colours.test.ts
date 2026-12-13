import { describe, expect, it } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { partColours } from "./colours";

const state = (parts: DesignState["parts"]): DesignState => ({
  schema: "atelier/design-state@1",
  base: { assetId: "a", blobHash: "0".repeat(64) },
  parts,
  accessories: [],
  presentation: { environment: "atelier", exposure: 1, background: "#d8d5cf", mannequin: true },
});

describe("partColours", () => {
  it("lists explicit part colours in order, lowercased", () => {
    expect(partColours(state({ "p0-shell": { color: "#2C3A66" }, "p2-waistband": { color: "#efe6d8" } }))).toEqual(["#2c3a66", "#efe6d8"]);
  });
  it("skips hidden parts, fabric-only parts and near-duplicates", () => {
    const s = state({ a: { color: "#2c3a66" }, b: { color: "#2d3b67" }, c: { material: "denim" }, d: { color: "#aa0000", visible: false } });
    expect(partColours(s)).toEqual(["#2c3a66"]);
  });
  it("is empty when the designer set no colour", () => {
    expect(partColours(state({ a: { material: "linen" } }))).toEqual([]);
  });
});
