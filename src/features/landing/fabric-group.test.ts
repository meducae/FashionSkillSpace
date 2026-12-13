import { describe, expect, it } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { mainFabricGroup, previewWithFabric } from "./fabric-group";

// v-ux-shirt-3 after the reseed: a bouclé shell (body, front panel, placket), saffron buttons, a hidden collar.
const shirt: DesignState = {
  schema: "atelier/design-state@1",
  base: { assetId: "shirt", blobHash: "0".repeat(64) },
  parts: {
    "p0-body": { color: "#2f4858", material: "wool-boucle" },
    "p1-collar": { visible: false },
    "p2-buttons": { color: "#d8a03d" },
    "p3-front-panel": { color: "#2f4858", material: "wool-boucle" },
    "p4-button-detail": { color: "#2F4858", material: "wool-boucle" },
  },
  accessories: [],
  presentation: { environment: "atelier", exposure: 1, background: "#d8d5cf", mannequin: false },
};

describe("mainFabricGroup", () => {
  it("is every visible part sharing the main fabric and colour; trims and hidden parts stay out", () => {
    expect(mainFabricGroup(shirt.parts)).toEqual(["p0-body", "p3-front-panel", "p4-button-detail"]);
  });
  it("prefers the largest group even when a trim is listed first", () => {
    const parts = { a: { color: "#d8a03d" }, b: { material: "linen", color: "#eeeeee" }, c: { material: "linen", color: "#eeeeee" } };
    expect(mainFabricGroup(parts)).toEqual(["b", "c"]);
  });
  it("is empty when the designer styled nothing", () => {
    expect(mainFabricGroup({ a: {}, b: { visible: false } })).toEqual([]);
  });
});

describe("previewWithFabric", () => {
  const group = mainFabricGroup(shirt.parts);
  it("dresses the whole shell in the picked fabric as itself, buttons untouched", () => {
    const p = previewWithFabric(shirt, group, "velvet", null).parts;
    expect(p["p0-body"]).toEqual({ material: "velvet" });
    expect(p["p3-front-panel"]).toEqual({ material: "velvet" });
    expect(p["p2-buttons"]).toEqual({ color: "#d8a03d" });
    expect(p["p1-collar"]).toEqual({ visible: false });
  });
  it("tints the picked fabric with a picked colour, and never mutates the original state", () => {
    const p = previewWithFabric(shirt, group, "linen", "#7a2e2a").parts;
    expect(p["p4-button-detail"]).toEqual({ material: "linen", color: "#7a2e2a" });
    expect(shirt.parts["p0-body"]).toEqual({ color: "#2f4858", material: "wool-boucle" });
  });
  it("returns the state unchanged when nothing is picked", () => {
    expect(previewWithFabric(shirt, group, null, null)).toBe(shirt);
  });
});
