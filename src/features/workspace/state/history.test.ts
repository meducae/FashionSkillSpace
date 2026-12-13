import { describe, expect, it } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { createInitialState } from "@/lib/design-state";
import { canRedo, canUndo, createHistory, HISTORY_LIMIT, push, redo, seal, undo } from "./history";
import { setPartFields } from "./edits";

const base = (): DesignState => createInitialState({ assetId: "dress", blobHash: "a".repeat(64) });
const withRoughness = (s: DesignState, r: number) => setPartFields(s, "p0-shell", { roughness: r });

describe("history", () => {
  it("pushes, undoes and redoes exact snapshots", () => {
    const s0 = base();
    const s1 = setPartFields(s0, "p0-shell", { color: "#6b1e2e" });
    const s2 = setPartFields(s1, "p1-collar", { color: "#f4efe6" });
    let h = push(push(createHistory(s0), s1, { now: 0 }), s2, { now: 5000 });
    expect(h.present).toBe(s2);
    h = undo(h);
    expect(h.present).toBe(s1);
    h = undo(h);
    expect(h.present).toBe(s0);
    expect(canUndo(h)).toBe(false);
    h = redo(redo(h));
    expect(h.present).toBe(s2);
    expect(canRedo(h)).toBe(false);
  });

  it("ignores no-op pushes (deep equal states)", () => {
    const s0 = base();
    const h = createHistory(s0);
    expect(push(h, structuredClone(s0))).toBe(h);
  });

  it("coalesces a slider drag into one undo step", () => {
    const s0 = base();
    let h = createHistory(s0);
    for (let i = 1; i <= 10; i++) h = push(h, withRoughness(h.present, i / 10), { key: "roughness", now: i * 16 });
    expect(h.past).toHaveLength(1);
    expect(h.present.parts["p0-shell"]?.roughness).toBe(1);
    expect(undo(h).present).toBe(s0);
  });

  it("seal() ends a gesture; the same key starts a new step", () => {
    let h = createHistory(base());
    h = push(h, withRoughness(h.present, 0.2), { key: "roughness", now: 0 });
    h = seal(h);
    h = push(h, withRoughness(h.present, 0.4), { key: "roughness", now: 10 });
    expect(h.past).toHaveLength(2);
  });

  it("a gesture that returns to its start leaves no undo step", () => {
    const s0 = base();
    let h = createHistory(s0);
    h = push(h, withRoughness(s0, 0.3), { key: "r", now: 0 });
    h = push(h, s0, { key: "r", now: 10 });
    expect(h.past).toHaveLength(0);
    expect(h.present).toBe(s0);
  });

  it("a new edit clears the redo stack", () => {
    const s0 = base();
    let h = push(createHistory(s0), withRoughness(s0, 0.5), { now: 0 });
    h = undo(h);
    h = push(h, withRoughness(s0, 0.7), { now: 1 });
    expect(canRedo(h)).toBe(false);
  });

  it(`keeps at most ${HISTORY_LIMIT} steps`, () => {
    let h = createHistory(base());
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = push(h, withRoughness(h.present, (i % 100) / 100 + 0.001), { now: i * 5000 });
    expect(h.past.length).toBe(HISTORY_LIMIT);
  });
});
