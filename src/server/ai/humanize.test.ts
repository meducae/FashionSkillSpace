import { describe, expect, it } from "vitest";
import { describeGarmentChange, humanizeChanges } from "./humanize";

describe("garment construction changes for the model (D-023)", () => {
  it("names fields and options with the garment glossary", () => {
    expect(describeGarmentChange("neckline", "stand", "shirt-collar")).toEqual({
      target: "garment construction",
      field: "Collar and neckline",
      from: "Stand collar",
      to: "Shirt collar",
    });
    expect(describeGarmentChange("closure", "zip", "buttons")).toMatchObject({ field: "Fastening", from: "Zip", to: "Buttons" });
  });

  it("gives measurements in cm and panels as added or removed", () => {
    expect(describeGarmentChange("body.ease", 20, 32)).toMatchObject({ field: "Fit", from: "20 cm", to: "32 cm" });
    expect(describeGarmentChange("panels.side", false, true)).toMatchObject({ field: "Side panels", from: "none", to: "yes" });
  });

  it("falls back to the raw path for anything unknown, and runs inside humanizeChanges", () => {
    expect(describeGarmentChange("v", 1, 2)).toMatchObject({ field: "v", from: "1", to: "2" });
    const names = { part: (id: string) => id, fabric: () => undefined, accessory: (id: string) => id, locale: "en" as const };
    expect(humanizeChanges([{ scope: "garment", path: "hem", from: "straight", to: "rib" }], names)).toEqual([
      { target: "garment construction", field: "Hem", from: expect.any(String), to: expect.any(String) },
    ]);
  });
});
