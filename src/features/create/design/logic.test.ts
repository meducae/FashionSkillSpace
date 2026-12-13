import { describe, expect, it } from "vitest";
import { applyFabricToLook, createInput, changeType, fabricRegions, lookFor, newDraft, partIdFor, previewState, regionOfPart, setRegions, sha256Hex, sharedField, withSpec } from "./logic";

describe("design builder logic", () => {
  it("starts from the type's preset with no look", () => {
    const d = newDraft("hoodie");
    expect(d.spec.type).toBe("hoodie");
    expect(d.spec.neckline).toBe("hood");
    expect(d.look).toEqual({});
  });

  it("maps regions to the generated part ids and back", () => {
    const d = newDraft("hoodie"); // body, sleeves, cuffs, hood, pockets, hem-band, lining
    expect(partIdFor(d.spec, "body")).toBe("p0-body");
    expect(partIdFor(d.spec, "hood")).toBe("p3-hood");
    expect(partIdFor(d.spec, "collar")).toBeNull();
    expect(regionOfPart(d.spec, "p1-sleeves")).toBe("sleeves");
  });

  it("previews the look on the generated parts, with the spec carried in the state", () => {
    let d = newDraft("jacket");
    d = { ...d, look: setRegions(d.look, ["body", "sleeves"], { material: "denim", color: "#253455" }) };
    const s = previewState(d, { blobHash: "a".repeat(64) });
    expect(s.base.blobHash).toBe("a".repeat(64));
    expect(s.parts).toEqual({ "p0-body": { material: "denim", color: "#253455" }, "p1-sleeves": { material: "denim", color: "#253455" } });
    expect(s.garment).toEqual(d.spec);
    expect(s.presentation.mannequin).toBe(false);
  });

  it("drops the fabric of a region the spec no longer has", () => {
    let d = newDraft("hoodie");
    d = { ...d, look: setRegions(d.look, ["hood", "body"], { material: "jersey-knit" }) };
    d = withSpec(d, { ...d.spec, neckline: "crew" });
    expect(d.look).toEqual({ body: { material: "jersey-knit" } });
    expect(lookFor(d.spec, { hood: { color: "#000000" } })).toEqual({});
  });

  it("re-bases on a new type and keeps the regions that still exist", () => {
    let d = newDraft("jacket");
    d = { ...d, look: setRegions(d.look, ["body", "collar"], { color: "#111214" }) };
    const coat = changeType(d, "coat"); // lapels, no stand collar
    expect(coat.spec.type).toBe("coat");
    expect(coat.look).toEqual({ body: { color: "#111214" } });
  });

  it("removes a field with undefined and the region when nothing is left", () => {
    const look = setRegions({ body: { material: "linen", color: "#ece6da" } }, ["body"], { color: undefined });
    expect(look).toEqual({ body: { material: "linen" } });
    expect(setRegions(look, ["body"], { material: undefined })).toEqual({});
  });

  it("builds the create request from the draft", () => {
    let d = newDraft("chapan");
    d = { ...d, look: setRegions(d.look, ["body", "collar"], { material: "velvet" }) };
    const body = createInput(d, "Night chapan");
    expect(body.title).toBe("Night chapan");
    expect(body.spec.type).toBe("chapan");
    expect(body.look.parts).toEqual({ body: { material: "velvet" } });
  });

  it("hashes bytes as hex sha-256", async () => {
    expect(await sha256Hex(new TextEncoder().encode("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("fabrics on regions", () => {
  it("puts a fabric on regions like the studio: finish reset, colour kept only on tintable fabrics", () => {
    const start = { body: { material: "linen", color: "#253455", roughness: 0.4 }, sleeves: { color: "#253455" } };
    expect(applyFabricToLook(start, ["body", "sleeves"], { id: "denim", tintable: true })).toEqual({
      body: { material: "denim", color: "#253455" },
      sleeves: { material: "denim", color: "#253455" },
    });
    expect(applyFabricToLook(start, ["body"], { id: "adras-1", tintable: false }).body).toEqual({ material: "adras-1" });
  });

  it("gives a natural colour only to regions without one", () => {
    const look = applyFabricToLook({ body: { color: "#111214" } }, ["body", "sleeves"], { id: "cotton-poplin", tintable: true }, "#f0eee8");
    expect(look).toEqual({ body: { material: "cotton-poplin", color: "#111214" }, sleeves: { material: "cotton-poplin", color: "#f0eee8" } });
    expect(applyFabricToLook({}, ["body"], { id: "adras-1", tintable: false }, "#f0eee8")).toEqual({ body: { material: "adras-1" } });
  });

  it("reads the value regions share, and lists the regions that take fabric", () => {
    const look = { body: { material: "denim" }, sleeves: { material: "denim" }, collar: { material: "velvet" } };
    expect(sharedField(look, ["body", "sleeves"], "material")).toBe("denim");
    expect(sharedField(look, ["body", "collar"], "material")).toBeNull();
    expect(fabricRegions(newDraft("jacket").spec)).not.toContain("hardware");
  });
});
