import { describe, expect, it } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { createInitialState } from "@/lib/design-state";
import { setPartFields, setPresentation } from "./edits";
import { rebaseOnto } from "./rebase";
import { presetFor } from "@/contracts/garment";

const base = (): DesignState =>
  setPartFields(createInitialState({ assetId: "dress", blobHash: "c".repeat(64) }), "p0-shell", {
    material: "wool-gabardine",
    color: "#1c1c1c",
  });

describe("rebaseOnto", () => {
  it("combines changes to different fields onto their version", () => {
    const b = base();
    const mine = setPartFields(b, "p1-collar", { color: "#f4efe6" });
    const theirs = setPartFields(b, "p0-shell", { material: "silk-satin" });
    const r = rebaseOnto(b, mine, theirs);
    expect(r.conflicts).toEqual([]);
    expect(r.state.parts["p0-shell"]?.material).toBe("silk-satin");
    expect(r.state.parts["p1-collar"]?.color).toBe("#f4efe6");
    expect(r.applied).toHaveLength(1);
  });

  it("reports the same field changed to different values as a conflict and keeps theirs", () => {
    const b = base();
    const mine = setPartFields(b, "p0-shell", { color: "#6b1e2e" });
    const theirs = setPartFields(b, "p0-shell", { color: "#203a5c" });
    const r = rebaseOnto(b, mine, theirs);
    expect(r.conflicts.map((c) => c.target)).toEqual(["part:p0-shell:color"]);
    expect(r.state.parts["p0-shell"]?.color).toBe("#203a5c");
  });

  it("identical changes on both sides are not conflicts", () => {
    const b = base();
    const mine = setPresentation(b, { environment: "studio" });
    const theirs = setPresentation(b, { environment: "studio" });
    const r = rebaseOnto(b, mine, theirs);
    expect(r.conflicts).toEqual([]);
    expect(r.applied).toEqual([]);
  });

  it("carries removals (field cleared back to the fabric value)", () => {
    const b = base();
    const mine = setPartFields(b, "p0-shell", { color: undefined });
    const theirs = setPresentation(b, { exposure: 1.3 });
    const r = rebaseOnto(b, mine, theirs);
    expect(r.state.parts["p0-shell"]).toEqual({ material: "wool-gabardine" });
    expect(r.state.presentation.exposure).toBe(1.3);
  });
});

describe("rebaseOnto with a created garment (spec + generated base)", () => {
  const withSpec = (assetId: string, neckline: "crew" | "v-neck"): DesignState => {
    const s = createInitialState({ assetId, blobHash: assetId.padEnd(64, "0") });
    const spec = presetFor("tshirt");
    spec.neckline = neckline;
    return { ...s, garment: spec };
  };

  it("carries my spec together with its base when they did not touch the design", () => {
    const base = withSpec("a1", "crew");
    const mine = withSpec("a2", "v-neck");
    const theirs = setPartFields(base, "p0-body", { color: "#112233" });
    const r = rebaseOnto(base, mine, theirs);
    expect(r.conflicts).toEqual([]);
    expect(r.state.base.assetId).toBe("a2");
    expect(r.state.garment?.neckline).toBe("v-neck");
    expect(r.state.parts["p0-body"]?.color).toBe("#112233");
  });

  it("is one conflict when both sides changed the design, never their geometry with my spec", () => {
    const base = withSpec("a1", "crew");
    const mine = withSpec("a2", "v-neck");
    const theirs = { ...withSpec("a3", "crew"), garment: { ...presetFor("tshirt"), hem: "curved" as const } };
    const r = rebaseOnto(base, mine, theirs);
    expect(r.conflicts.map((c) => c.target)).toEqual(["base"]);
    expect(r.state.base.assetId).toBe("a3");
  });
});
