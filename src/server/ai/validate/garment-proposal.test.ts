import { describe, expect, it } from "vitest";
import type { GarmentProposal } from "@/contracts/ai";
import { garmentIssues, presetFor } from "@/contracts/garment";
import { validateGarmentProposal } from "./garment-proposal";

const fabrics = new Map([
  ["denim", { tintable: true }],
  ["wool-coating", { tintable: true }],
  ["floral-jacquard", { tintable: false }],
]);

const jacket = (): GarmentProposal["spec"] => {
  const { v: _v, ...rest } = presetFor("jacket");
  void _v;
  return rest;
};

describe("validateGarmentProposal", () => {
  it("keeps a buildable spec and a grounded look as proposed", () => {
    const spec = { ...jacket(), body: { ...jacket().body, ease: 32, shoulderDrop: 10 }, panels: { yoke: false, side: true, sleeveStripe: false, edgeTrim: false } };
    const { output, dropped, spec: built } = validateGarmentProposal(
      {
        spec,
        look: [
          { region: "body", fabricId: "denim", colour: "#1F2A44" },
          { region: "side-panels", fabricId: "floral-jacquard", colour: null },
          { region: "collar", fabricId: "denim", colour: null },
        ],
        notes: ["Adras is not in the library yet: the side panels use the printed jacquard."],
      },
      { fabrics },
    );
    expect(dropped).toEqual([]);
    expect(garmentIssues(built)).toEqual([]);
    expect(output.spec).toEqual(spec);
    expect(output.look).toEqual([
      { region: "body", fabricId: "denim", colour: "#1f2a44" },
      { region: "side-panels", fabricId: "floral-jacquard", colour: null },
      { region: "collar", fabricId: "denim", colour: null },
    ]);
  });

  it("repairs what the engine cannot build and lists every repair", () => {
    // A 130 cm coat with a crew neck and a kangaroo pocket: out of range, and neither option exists for coats.
    const spec = { ...jacket(), type: "coat" as const, body: { length: 130, ease: 18, flare: 10, shoulderDrop: 2 }, neckline: "crew" as const, pockets: { chest: "welt" as const, hip: "kangaroo" as const } };
    const { output, dropped, spec: built } = validateGarmentProposal({ spec, look: [], notes: [] }, { fabrics });
    expect(garmentIssues(built)).toEqual([]);
    expect(output.spec.body.length).toBe(125);
    expect(output.spec.neckline).toBe("lapel");
    expect(output.spec.pockets.hip).toBe("welt");
    expect(dropped.map((d) => d.reason)).toEqual(
      expect.arrayContaining(["spec_repaired:body.length", "spec_repaired:neckline", "spec_repaired:pockets.hip"]),
    );
  });

  it("drops regions the spec does not have, unknown fabrics, bad colours and colours on printed fabric", () => {
    const { output, dropped } = validateGarmentProposal(
      {
        spec: jacket(), // stand collar, zip, no panels, no hood
        look: [
          { region: "hood", fabricId: "denim", colour: null },
          { region: "body", fabricId: "adras-silk", colour: "#123456" },
          { region: "body", fabricId: "denim", colour: null },
          { region: "sleeves", fabricId: null, colour: "navy" },
          { region: "collar", fabricId: "floral-jacquard", colour: "#ff0000" },
        ],
        notes: [],
      },
      { fabrics },
    );
    expect(output.look).toEqual([
      { region: "body", fabricId: null, colour: "#123456" },
      { region: "collar", fabricId: "floral-jacquard", colour: null },
    ]);
    expect(dropped.map((d) => d.reason)).toEqual([
      "region_absent:hood",
      "unknown_fabric:adras-silk",
      "duplicate:body",
      "colour_invalid:navy",
      "empty_op:sleeves",
      "untintable_colour:collar",
    ]);
  });
});
