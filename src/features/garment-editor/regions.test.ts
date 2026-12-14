import { describe, expect, it } from "vitest";
import { regionOfPart, regionPartsOf } from "./regions";

const manifest = (names: string[]) =>
  ({ parts: names.map((name, i) => ({ id: `p${i}-${name}`, name })) }) as unknown as Parameters<typeof regionPartsOf>[0];

describe("regions of a generated base", () => {
  it("reads part ids by name, never by position", () => {
    const m = manifest(["body", "sleeves", "collar"]);
    expect(regionPartsOf(m)).toEqual({ body: "p0-body", sleeves: "p1-sleeves", collar: "p2-collar" });
    expect(regionOfPart(m, "p2-collar")).toBe("collar");
    expect(regionOfPart(m, "p9-unknown")).toBeNull();
  });
});
