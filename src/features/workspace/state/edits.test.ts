import { describe, expect, it } from "vitest";
import type { FabricMaterial } from "@/contracts/asset";
import { designStateSchema, type DesignState } from "@/contracts/design-state";
import { createInitialState } from "@/lib/design-state";
import {
  addAccessory,
  applyFabric,
  clearPartFields,
  defaultAccessoryTransform,
  nextAccessoryId,
  removeAccessory,
  resetPart,
  setPartFields,
  setPartVisible,
  setPresentation,
  updateAccessory,
} from "./edits";

const HASH = "b".repeat(64);
const base = (): DesignState => createInitialState({ assetId: "dress", blobHash: HASH });

function fabric(id: string, tintable: boolean): FabricMaterial {
  return {
    id,
    name: { en: id, uz: id, ru: id },
    category: "silk",
    description: { en: "", uz: "", ru: "" },
    maps: { baseColor: null, normal: null, roughness: null, ao: null },
    tileSizeCm: 10,
    defaults: { color: "#ffffff", roughness: 0.4, metalness: 0, sheen: 0.6, sheenColor: "#ffffff", sheenRoughness: 0.3 },
    tintable,
    thumbnail: "/library/x.webp",
    license: { license: "CC0-1.0", title: id, author: "a", sourceUrl: "https://example.org", attribution: null, modifications: null },
  };
}

describe("edits", () => {
  it("never mutates the input state", () => {
    const s = base();
    const frozen = structuredClone(s);
    setPartFields(s, "p0", { color: "#112233" });
    setPresentation(s, { exposure: 2 });
    expect(s).toEqual(frozen);
  });

  it("undefined removes a field and empty overrides disappear", () => {
    let s = setPartFields(base(), "p0", { color: "#112233", roughness: 0.5 });
    s = setPartFields(s, "p0", { color: undefined });
    expect(s.parts.p0).toEqual({ roughness: 0.5 });
    s = clearPartFields(s, "p0", ["roughness"]);
    expect(s.parts.p0).toBeUndefined();
  });

  it("applyFabric keeps colour on tintable fabrics and clears the old finish", () => {
    let s = setPartFields(base(), "p0", { color: "#6b1e2e", roughness: 0.9, sheen: 0.1 });
    s = applyFabric(s, ["p0"], fabric("silk-satin", true));
    expect(s.parts.p0).toEqual({ color: "#6b1e2e", material: "silk-satin" });
    s = applyFabric(s, ["p0"], fabric("lame-gold", false));
    expect(s.parts.p0).toEqual({ material: "lame-gold" });
  });

  it("visibility true is stored as no override", () => {
    let s = setPartVisible(base(), "p2", false);
    expect(s.parts.p2).toEqual({ visible: false });
    s = setPartVisible(s, "p2", true);
    expect(s.parts.p2).toBeUndefined();
  });

  it("resetPart removes every override of the part", () => {
    const s = resetPart(setPartFields(base(), "p0", { color: "#000000", material: "denim" }), "p0");
    expect(s.parts).toEqual({});
  });

  it("accessories: add, update, remove with stable ids; result stays schema-valid", () => {
    let s = base();
    const id = nextAccessoryId(s);
    expect(id).toBe("acc-1");
    s = addAccessory(s, {
      id,
      assetId: "bag",
      blobHash: HASH,
      transform: { position: [0.4, 0, 0], rotation: [0, 0, 0], scale: 1 },
      parts: {},
      visible: true,
    });
    expect(nextAccessoryId(s)).toBe("acc-2");
    s = updateAccessory(s, id, { visible: false });
    expect(s.accessories[0]?.visible).toBe(false);
    expect(designStateSchema.safeParse(s).success).toBe(true);
    s = removeAccessory(s, id);
    expect(s.accessories).toEqual([]);
  });

  it("flat-lay placement puts accessories to the right of the garment on its lowest level", () => {
    const garment = { min: [-0.3, 0, -0.15] as [number, number, number], max: [0.3, 1.4, 0.15] as [number, number, number] };
    const bag = { min: [-0.1, -0.05, -0.05] as [number, number, number], max: [0.1, 0.2, 0.05] as [number, number, number] };
    const t = defaultAccessoryTransform(garment, bag, [], () => null);
    // left edge of the bag = garment right edge + 8 cm gap
    expect(t.position[0] + bag.min[0]).toBeCloseTo(0.38, 4);
    // bag rests on the garment's lowest point
    expect(t.position[1] + bag.min[1]).toBeCloseTo(0, 4);
    const second = defaultAccessoryTransform(
      garment,
      bag,
      [{ id: "acc-1", assetId: "bag", blobHash: HASH, transform: t, parts: {}, visible: true }],
      () => bag,
    );
    expect(second.position[0] + bag.min[0]).toBeCloseTo(t.position[0] + bag.max[0] + 0.08, 4);
  });
});
