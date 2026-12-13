import { describe, expect, it } from "vitest";
import { carryByRegion, regionOfPart, regionPartsOf } from "./regions";

const manifest = (names: string[]) =>
  ({ parts: names.map((name, i) => ({ id: `p${i}-${name}`, name })) }) as unknown as Parameters<typeof regionPartsOf>[0];

describe("regions of a generated base", () => {
  it("reads part ids by name, never by position", () => {
    const m = manifest(["body", "sleeves", "collar"]);
    expect(regionPartsOf(m)).toEqual({ body: "p0-body", sleeves: "p1-sleeves", collar: "p2-collar" });
    expect(regionOfPart(m, "p2-collar")).toBe("collar");
    expect(regionOfPart(m, "p9-unknown")).toBeNull();
  });

  it("carries fabrics and colours onto a regenerated base by region, dropping regions that are gone", () => {
    const before = regionPartsOf(manifest(["body", "sleeves", "collar"]));
    const after = regionPartsOf(manifest(["body", "sleeves", "hood", "pockets"])); // collar → hood, pockets added
    const parts = { "p0-body": { material: "wool", color: "#a5533b" }, "p2-collar": { color: "#cccccc" } };
    expect(carryByRegion(parts, before, after)).toEqual({ "p0-body": { material: "wool", color: "#a5533b" } });
  });
});
