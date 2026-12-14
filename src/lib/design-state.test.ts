import { describe, expect, it } from "vitest";
import { designStateSchema, type DesignState } from "@/contracts/design-state";
import {
  applyPatch,
  canonicalizeState,
  changedPartIds,
  createInitialState,
  diffStates,
  hashState,
  makePartId,
} from "./design-state";

const HASH = "a".repeat(64);

function sample(): DesignState {
  const s = createInitialState({ assetId: "asset_dress", blobHash: HASH });
  s.parts["p0-shell"] = { material: "wool-gabardine", color: "#1C1C1C", roughness: 0.81234567 };
  return s;
}

describe("design-state", () => {
  it("initial state is schema-valid", () => {
    expect(designStateSchema.safeParse(sample()).success).toBe(true);
  });

  it("hash ignores key order, hex case and float noise", async () => {
    const a = sample();
    const b: DesignState = {
      presentation: { ...a.presentation },
      accessories: [],
      parts: { "p0-shell": { roughness: 0.812345671, color: "#1c1c1c", material: "wool-gabardine" } },
      base: { blobHash: HASH, assetId: "asset_dress" },
      schema: a.schema,
    };
    expect(await hashState(a)).toBe(await hashState(b));
    expect(await hashState(a)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("hash changes when a visible property changes", async () => {
    const a = sample();
    const b = applyPatch(a, [{ op: "set_part", partId: "p0-shell", set: { color: "#6b1e2e" } }]);
    expect(await hashState(a)).not.toBe(await hashState(b));
  });

  it("canonical form drops empty part overrides", () => {
    const s = sample();
    s.parts["p1-lining"] = {};
    expect(Object.keys(canonicalizeState(s).parts)).toEqual(["p0-shell"]);
  });

  it("diff lists exact field changes deterministically", () => {
    const a = sample();
    const b = applyPatch(a, [
      { op: "set_part", partId: "p0-shell", set: { material: "silk-satin", color: "#6b1e2e" } },
      { op: "set_part", partId: "p2-collar", set: { color: "#f4efe6" } },
      { op: "set_presentation", set: { environment: "studio" } },
    ]);
    expect(diffStates(a, b)).toEqual([
      { scope: "part", partId: "p0-shell", field: "material", from: "wool-gabardine", to: "silk-satin" },
      { scope: "part", partId: "p0-shell", field: "color", from: "#1c1c1c", to: "#6b1e2e" },
      { scope: "part", partId: "p2-collar", field: "color", from: null, to: "#f4efe6" },
      { scope: "presentation", field: "environment", from: "atelier", to: "studio" },
    ]);
    expect(changedPartIds(a, b).sort()).toEqual(["p0-shell", "p2-collar"]);
    expect(diffStates(a, a)).toEqual([]);
  });

  it("applyPatch is immutable and clear_part removes fields", () => {
    const a = sample();
    const b = applyPatch(a, [{ op: "clear_part", partId: "p0-shell", fields: ["material", "color", "roughness"] }]);
    expect(a.parts["p0-shell"]?.material).toBe("wool-gabardine");
    expect(b.parts["p0-shell"]).toBeUndefined();
  });

  it("makePartId is stable and ascii-safe", () => {
    expect(makePartId(0, "Shell Fabric (Wool)")).toBe("p0-shell-fabric-wool");
    expect(makePartId(3, "Ко́лар")).toBe("p3");
    expect(makePartId(2, undefined)).toBe("p2");
    expect(makePartId(1, "Café Lining")).toBe("p1-cafe-lining");
  });
});

describe("created garments (state.garment)", async () => {
  const { presetFor } = await import("@/contracts/garment");
  const { canonicalizeState: canon, diffStates: diff, hashState: hash, createInitialState: init } = await import("./design-state");
  const plain = init({ assetId: "ast_1", blobHash: "a".repeat(64) });

  it("keeps the spec in the canonical state, and leaves states without one (and their hashes) unchanged", async () => {
    const withSpec = { ...plain, garment: presetFor("jacket") };
    expect(canon(withSpec).garment).toEqual(presetFor("jacket"));
    expect("garment" in canon(plain)).toBe(false);
    expect(await hash(plain)).toBe(await hash({ ...plain }));
    expect(await hash(withSpec)).not.toBe(await hash(plain));
  });

  it("diffs a spec leaf by leaf, in the designer's order", () => {
    const a = { ...plain, garment: presetFor("jacket") };
    const b = { ...plain, garment: { ...presetFor("jacket"), neckline: "hood" as const, body: { ...presetFor("jacket").body, length: 72 } } };
    expect(diff(a, b)).toEqual([
      { scope: "garment", path: "body.length", from: 66, to: 72 },
      { scope: "garment", path: "neckline", from: "stand", to: "hood" },
    ]);
    expect(diff(plain, a)).toEqual([{ scope: "garment", path: "", from: null, to: presetFor("jacket") }]);
    expect(diff(a, a)).toEqual([]);
  });
});
