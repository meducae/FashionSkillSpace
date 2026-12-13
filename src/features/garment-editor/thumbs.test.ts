import { describe, expect, it } from "vitest";
import { presetFor, regionsFor, type GarmentSpec } from "@/contracts/garment";
import type { FlatDrawing } from "./FlatSvg";
import { groupThumbs } from "./thumbs";
import { withOption } from "./model";

/** A stand-in drawFlat: every region of the spec as a box; collars and hoods sit at the top, wider for a hood. */
function draw(spec: GarmentSpec): FlatDrawing {
  const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`;
  const boxes: Partial<Record<string, string>> = {
    body: rect(0, 0, 60, spec.body.length),
    collar: rect(20, -4, 20, 8),
    hood: rect(10, -30, 40, 34),
    lapels: rect(18, 4, 24, 30),
    sleeves: rect(-20, 2, 100, 50),
    pockets: rect(10, 30, 40, 20),
  };
  return {
    viewBox: "-30 -40 120 160",
    regions: regionsFor(spec).filter((r) => boxes[r]).map((region) => ({ region, d: boxes[region]! })),
    details: [],
  };
}

describe("option thumbnails", () => {
  it("frame every option of a group with ONE crop (the union of what they change)", () => {
    const jacket = presetFor("jacket");
    const specs = ["stand", "hood", "lapel", "collarless"].map((n) => withOption(jacket, "neckline", n));
    const { crop, thumbs } = groupThumbs("neckline", specs, draw);
    // Collarless changes the body's own outline, so the whole row draws the body solid, the collar parts on top.
    expect(thumbs.map((t) => t.focus)).toEqual([["body", "collar"], ["body", "hood"], ["body", "lapels"], ["body"]]);
    // The hood is the largest: the shared crop must contain it, so every tile shows the same zoom.
    expect(crop![1]).toBeLessThanOrEqual(-30);
    expect(crop![1] + crop![3]).toBeGreaterThanOrEqual(34);
  });

  it("crops options without a separate region to the part of the body that carries them", () => {
    const tee = presetFor("tshirt");
    const { thumbs, crop } = groupThumbs("neckline", ["crew", "v-neck"].map((n) => withOption(tee, "neckline", n)), draw);
    expect(thumbs.every((t) => t.focus.join() === "body")).toBe(true);
    expect(crop![3]).toBeLessThan(tee.body.length); // the top of the body, not all of it
  });
});

describe("solid or ghost, once per group", () => {
  it("ghosts the context in every pocket tile, the pocket alone solid", () => {
    const shirt = presetFor("shirt");
    const { thumbs } = groupThumbs("pockets.chest", ["none", "patch", "welt"].map((v) => withOption(shirt, "pockets.chest", v)), draw);
    expect(thumbs.map((t) => t.focus)).toEqual([[], ["pockets"], ["pockets"]]);
  });
});

describe("pocket rows", () => {
  it("frame the chest or hip area of the body, not both pockets of the region", () => {
    const shirt = presetFor("shirt");
    const chest = groupThumbs("pockets.chest", ["none", "patch"].map((v) => withOption(shirt, "pockets.chest", v)), draw);
    const hip = groupThumbs("pockets.hip", ["none", "patch"].map((v) => withOption(shirt, "pockets.hip", v)), draw);
    expect(chest.crop![1]).toBeLessThan(hip.crop![1]); // the chest row sits higher on the garment
    expect(chest.crop![3]).toBeLessThan(shirt.body.length * 0.5);
  });
});
