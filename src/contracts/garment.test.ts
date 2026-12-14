import { describe, expect, it } from "vitest";
import {
  CHEST_POCKETS,
  CLOSURES,
  CUFFS,
  GARMENT_RULES,
  GARMENT_TYPES,
  garmentIssues,
  garmentSpecSchema,
  HEMS,
  HIP_POCKETS,
  NECKLINES,
  normalizeGarmentSpec,
  presetFor,
  regionsFor,
  type GarmentSpec,
} from "./garment";

describe("garment spec contract", () => {
  it("every type's preset is schema-valid, compatible and produces a body", () => {
    for (const type of GARMENT_TYPES) {
      const spec = presetFor(type);
      expect(garmentSpecSchema.parse(spec)).toEqual(spec);
      expect(garmentIssues(spec), type).toEqual([]);
      expect(regionsFor(spec)[0]).toBe("body");
      expect(normalizeGarmentSpec(spec)).toEqual(spec);
    }
  });

  it("normalising any combination of options gives a compatible spec of the same type", () => {
    let checked = 0;
    for (const type of GARMENT_TYPES) {
      for (const neckline of NECKLINES)
        for (const closure of CLOSURES)
          for (const hem of HEMS)
            for (const cuff of CUFFS)
              for (const chest of CHEST_POCKETS)
                for (const hip of HIP_POCKETS) {
                  const raw: GarmentSpec = {
                    ...presetFor(type),
                    neckline,
                    closure,
                    hem,
                    sleeve: { length: checked % 3 === 0 ? 0 : 30, width: 30, cuff },
                    body: { length: checked % 2 ? 20 : 200, ease: 50, flare: -20, shoulderDrop: 20 },
                    pockets: { chest, hip },
                    panels: { yoke: true, side: true, sleeveStripe: true, edgeTrim: true },
                  };
                  const spec = normalizeGarmentSpec(raw);
                  expect(spec.type).toBe(type);
                  expect(garmentSpecSchema.safeParse(spec).success).toBe(true);
                  expect(garmentIssues(spec)).toEqual([]);
                  checked++;
                }
    }
    expect(checked).toBeGreaterThan(30_000);
  });

  it("names the incompatibilities it finds", () => {
    const hoodie = presetFor("hoodie");
    const codes = (s: GarmentSpec) => garmentIssues(s).map((i) => i.code);
    expect(codes({ ...hoodie, closure: "buttons" })).toContain("option_not_for_type");
    expect(codes({ ...presetFor("jacket"), sleeve: { length: 0, width: 9, cuff: "band" } })).toContain("cuff_without_sleeve");
    expect(codes({ ...presetFor("coat"), closure: "zip" })).toContain("lapel_needs_open_front");
    expect(codes({ ...presetFor("coat"), neckline: "hood", closure: "wrap" })).toContain("wrap_neckline");
    expect(codes({ ...presetFor("shirt"), body: { ...presetFor("shirt").body, length: 120 } })).toContain("out_of_range");
  });

  it("lists the regions a spec produces, in the fixed material order", () => {
    // A hood shows its lining inside.
    expect(regionsFor(presetFor("hoodie"))).toEqual(["body", "sleeves", "cuffs", "hood", "pockets", "hem-band", "lining"]);
    expect(regionsFor(presetFor("chapan"))).toEqual(["body", "sleeves", "trim", "lining"]);
    expect(regionsFor(presetFor("vest"))).toEqual(["body", "placket", "pockets", "lining", "hardware"]);
    expect(GARMENT_RULES.shirt.preset.panels.yoke).toBe(true);
  });
});
