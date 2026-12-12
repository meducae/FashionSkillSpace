import { describe, expect, it } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { createInitialState } from "@/lib/design-state";
import { setPartFields, setPresentation } from "./edits";
import { rebaseOnto } from "./rebase";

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
