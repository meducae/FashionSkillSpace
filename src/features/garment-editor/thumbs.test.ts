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

/** A stand-in drawFlat with mirrored pairs: one subpath per side for sleeves, cuffs and hip pockets; centre line x = 0. */
function drawPairs(spec: GarmentSpec): FlatDrawing {
  const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`;
  const regions: FlatDrawing["regions"] = [{ region: "body", d: rect(-30, 0, 60, spec.body.length) }];
  if (spec.sleeve.length > 0) regions.push({ region: "sleeves", d: `${rect(-50, 0, 20, 60)} ${rect(30, 0, 20, 60)}` });
  if (spec.sleeve.cuff !== "none") regions.push({ region: "cuffs", d: `${rect(-50, 60, 20, 6)} ${rect(30, 60, 20, 6)}` });
  const pockets = [
    spec.pockets.chest !== "none" ? rect(8, 15, 12, 14) : "",
    spec.pockets.hip === "kangaroo" ? rect(-15, 50, 30, 18) : "",
    spec.pockets.hip === "patch" || spec.pockets.hip === "welt" ? `${rect(-24, 50, 14, 16)} ${rect(10, 50, 14, 16)}` : "",
  ].filter(Boolean);
  if (pockets.length) regions.push({ region: "pockets", d: pockets.join(" ") });
  return { viewBox: "-60 -10 120 100", regions, details: [] };
}

describe("mirrored pairs", () => {
  const shirt = presetFor("shirt"); // band cuffs, a chest pocket, no hip pockets

  it("crop a cuff row to the viewer's left cuff, not both cuffs and the garment between them", () => {
    const { crop } = groupThumbs("sleeve.cuff", ["band", "none", "turn-up"].map((v) => withOption(shirt, "sleeve.cuff", v)), drawPairs);
    expect(crop).toEqual([-50, 60, 20, 6]); // the left cuff; "No cuff" doesn't widen it
  });

  it("crop a pair of hip pockets to the left one, without the chest pocket shared by every option", () => {
    const { crop } = groupThumbs("pockets.hip", ["none", "patch"].map((v) => withOption(shirt, "pockets.hip", v)), drawPairs);
    expect(crop).toEqual([-24, 50, 14, 16]);
  });

  it("frame the armhole when the sleeves are taken off (every cuff option is disabled then)", () => {
    const sleeveless = { ...shirt, sleeve: { ...shirt.sleeve, length: 0, cuff: "none" } } as GarmentSpec;
    const { crop } = groupThumbs("sleeve.cuff", ["band", "none", "turn-up"].map((v) => withOption(sleeveless, "sleeve.cuff", v)), drawPairs);
    expect(crop).toEqual([-30, 0, 30, sleeveless.body.length * 0.4]); // the body's top on the viewer's left
  });

  it("keep the union for a single centred option (a kangaroo pocket) next to a pair", () => {
    const hoodie = withOption(shirt, "pockets.chest", "none");
    const specs = (["patch", "kangaroo"] as const).map((v) => ({ ...hoodie, pockets: { ...hoodie.pockets, hip: v } }));
    const { crop } = groupThumbs("pockets.hip", specs, drawPairs);
    expect(crop).toEqual([-24, 50, 39, 18]); // the left patch pocket and the whole kangaroo pocket
  });
});

describe("pocket rows", () => {
  it("crop the chest row to the chest pocket, the hip pockets of the shared region left out", () => {
    const shirt = { ...presetFor("shirt"), pockets: { chest: "patch", hip: "patch" } } as GarmentSpec;
    const chest = groupThumbs("pockets.chest", ["none", "patch", "welt"].map((v) => withOption(shirt, "pockets.chest", v)), drawPairs);
    expect(chest.crop).toEqual([8, 15, 12, 14]); // "No chest pocket" shows the same spot, empty
    const hip = groupThumbs("pockets.hip", ["none", "patch"].map((v) => withOption(shirt, "pockets.hip", v)), drawPairs);
    expect(chest.crop![1]).toBeLessThan(hip.crop![1]); // the chest row sits higher on the garment
  });
});

/** A stand-in drawFlat for hems: body, placket, the hem stitching (following the hem) and side vents when split. */
function drawHem(spec: GarmentSpec): FlatDrawing {
  const L = spec.body.length;
  const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`;
  const curved = spec.hem === "curved";
  const details: FlatDrawing["details"] = [
    { kind: "stitch", region: "body", d: curved ? `M-30 ${L - 6} L0 ${L + 2} L30 ${L - 6}` : `M-30 ${L - 2} L30 ${L - 2}` },
    { kind: "stitch", region: "placket", d: `M-1.5 10 L-1.5 ${curved ? L + 2 : L}` }, // changes too, but isn't the hem
  ];
  if (spec.hem === "split") {
    details.push({ kind: "seam", region: "body", d: `M-29 ${L} L-29 ${L - 10}` }, { kind: "seam", region: "body", d: `M29 ${L} L29 ${L - 10}` });
  }
  return { viewBox: "-40 -5 80 100", regions: [{ region: "body", d: rect(-30, 0, 60, L) }, { region: "placket", d: rect(-1.5, 10, 3, L - 10) }], details };
}

describe("hem row", () => {
  const shirt = presetFor("shirt"); // a curved hem; straight and side vents are the alternatives
  const { crop, thumbs } = groupThumbs("hem", ["curved", "straight", "split"].map((v) => withOption(shirt, "hem", v)), drawHem);

  it("frames the viewer's left lower corner: the side seam and the bottom 30 % of the body", () => {
    const L = shirt.body.length;
    const corner = [-30, L * 0.7, Math.min(30, L * 0.3), L * 0.3];
    expect(crop).toHaveLength(4);
    crop!.forEach((v, i) => expect(v).toBeCloseTo(corner[i]!, 6));
  });

  it("draws each option's own construction lines: the vent only on Side vents, never the placket", () => {
    const [curved, straight, split] = thumbs;
    expect(split!.marks!.filter((m) => m.kind === "seam")).toHaveLength(2); // a slit on each side seam
    expect(straight!.marks!.some((m) => m.kind === "seam")).toBe(false);
    expect([curved, straight, split].every((t) => t!.marks!.every((m) => m.region === "body"))).toBe(true);
  });
});
