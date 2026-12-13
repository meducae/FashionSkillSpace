import { describe, expect, it } from "vitest";
import type { LibraryFabric } from "@/features/workspace/data/types";
import { canTint, changesCount, currentColour, currentFabric, initialStateFor, targetParts, toggleAccessory, withColour, withFabric } from "./logic";
import type { BuilderAccessory, BuilderGarment } from "./types";

const bounds = { min: [-0.3, 0, -0.1] as [number, number, number], max: [0.3, 0.7, 0.1] as [number, number, number] };
const part = (id: string, name: string) => ({ id, name, materialIndex: 0, meshNames: [], triangles: 1, hasUVs: true, baseColor: null, textures: [], bounds });
const shirt = {
  id: "shirt-classic",
  assetId: "ast-shirt",
  blobHash: "a".repeat(64),
  category: "shirt",
  name: { en: "Shirt", ru: "Рубашка", uz: "Koʻylak" },
  thumbnail: "",
  manifest: { parts: [part("p0-body", "body"), part("p1-collar", "collar")], bounds },
} as unknown as BuilderGarment;
const fabric = (id: string, tintable: boolean) => ({ id, tintable }) as unknown as LibraryFabric;
const bag: BuilderAccessory = { id: "bag-tote", assetId: "ast-bag", blobHash: "b".repeat(64), name: { en: "Bag", ru: "Сумка", uz: "Sumka" }, thumbnail: "", bounds };

describe("garment builder logic", () => {
  it("starts from the base garment with no overrides and no dress form", () => {
    const s = initialStateFor(shirt);
    expect(s.base).toEqual({ assetId: "ast-shirt", blobHash: "a".repeat(64) });
    expect(s.parts).toEqual({});
    expect(s.presentation.mannequin).toBe(false);
  });

  it("styles the whole garment or one part", () => {
    const all = targetParts(shirt, "all");
    expect(all).toEqual(["p0-body", "p1-collar"]);
    let s = withFabric(initialStateFor(shirt), all, fabric("linen", true));
    s = withColour(s, ["p1-collar"], "#4F8F8B");
    expect(currentFabric(s, all)).toBe("linen");
    expect(currentColour(s, ["p1-collar"])).toBe("#4f8f8b");
    expect(currentColour(s, all)).toBeNull(); // body and collar differ
    expect(changesCount(s)).toBe(3);
  });

  it("does not tint printed fabrics", () => {
    const fabrics = [fabric("floral-jacquard", false), fabric("linen", true)];
    const s = withFabric(initialStateFor(shirt), ["p0-body"], fabrics[0]);
    expect(canTint(s, ["p0-body"], fabrics)).toBe(false);
    expect(canTint(s, ["p1-collar"], fabrics)).toBe(true);
  });

  it("adds and removes an accessory beside the garment", () => {
    const on = toggleAccessory(initialStateFor(shirt), shirt, bag, [bag]);
    expect(on.accessories).toHaveLength(1);
    expect(on.accessories[0].assetId).toBe("ast-bag");
    expect(toggleAccessory(on, shirt, bag, [bag]).accessories).toHaveLength(0);
  });
});
