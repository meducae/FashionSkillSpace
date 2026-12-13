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

describe("linked parts and plain fabric", () => {
  const shirt3 = {
    ...shirt,
    manifest: { ...shirt.manifest, parts: [part("p0-body", "body"), part("p3-front-panel", "front-panel"), part("p4-button-detail", "button-detail")] },
  } as unknown as BuilderGarment;

  it("the body carries its linked parts unless they were styled on their own", async () => {
    const { withLinked } = await import("./logic");
    expect(withLinked(shirt3, ["p0-body"], new Set())).toEqual(["p0-body", "p3-front-panel", "p4-button-detail"]);
    expect(withLinked(shirt3, ["p0-body"], new Set(["p3-front-panel"]))).toEqual(["p0-body", "p4-button-detail"]);
    expect(withLinked(shirt3, ["p3-front-panel"], new Set())).toEqual(["p3-front-panel"]);
  });

  it("finds printed original parts that need a plain fabric before a colour", async () => {
    const { printedOriginals } = await import("./logic");
    const textured = {
      ...shirt3,
      manifest: { ...shirt3.manifest, parts: shirt3.manifest.parts.map((p) => ({ ...p, textures: ["baseColor"] })) },
    } as unknown as BuilderGarment;
    const s = withFabric(initialStateFor(textured), ["p3-front-panel"], fabric("linen", true));
    expect(printedOriginals(textured, s, ["p0-body", "p3-front-panel"])).toEqual(["p0-body"]);
  });
});

describe("framing the look", () => {
  it("frames garment and accessories together, and drops the pose with the last accessory", async () => {
    const { framingFor } = await import("./logic");
    const s0 = initialStateFor(shirt);
    expect(framingFor(shirt, s0, [bag])).toBeUndefined();
    const s1 = toggleAccessory(s0, shirt, bag, [bag]);
    const pose = s1.presentation.camera;
    expect(pose).toBeDefined();
    // The bag sits to the right of the garment, so the look's centre moves right of the garment's centre.
    expect(pose!.target[0]).toBeGreaterThan(0);
    // Every corner of the bag lies inside the 32° frustum seen from the pose.
    const placed = s1.accessories[0];
    const [px, py, pz] = pose!.position;
    const [tx, ty, tz] = pose!.target;
    const f = [tx - px, ty - py, tz - pz];
    const fl = Math.hypot(f[0], f[1], f[2]);
    const slope = Math.tan((32 * Math.PI) / 360);
    for (const x of [bounds.min[0], bounds.max[0]]) for (const y of [bounds.min[1], bounds.max[1]]) {
      const c = [placed.transform.position[0] + x, placed.transform.position[1] + y, placed.transform.position[2]];
      const v = [c[0] - px, c[1] - py, c[2] - pz];
      const along = (v[0] * f[0] + v[1] * f[1] + v[2] * f[2]) / fl;
      const off = Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - along ** 2));
      expect(off / along).toBeLessThan(slope * Math.SQRT2);
    }
    const s2 = toggleAccessory(s1, shirt, bag, [bag]);
    expect(s2.accessories).toHaveLength(0);
    expect(s2.presentation.camera).toBeUndefined();
  });
});
