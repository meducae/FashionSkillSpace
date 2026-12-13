import { describe, expect, it } from "vitest";
import { clamp, decimalsOf, scrubModeFromModifiers, scrubValue, snapToStep } from "./scrub";

describe("decimalsOf", () => {
  it("counts decimals as written", () => {
    expect(decimalsOf(1)).toBe(0);
    expect(decimalsOf(0.5)).toBe(1);
    expect(decimalsOf(0.01)).toBe(2);
    expect(decimalsOf(0.125)).toBe(3);
    expect(decimalsOf(-2.75)).toBe(2);
  });
  it("handles exponent notation", () => {
    expect(decimalsOf(1e-7)).toBe(7);
    expect(decimalsOf(2.5e-8)).toBe(9);
  });
  it("is 0 for non-finite input", () => {
    expect(decimalsOf(Number.NaN)).toBe(0);
    expect(decimalsOf(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("snapToStep", () => {
  it("snaps to the grid anchored at the base", () => {
    expect(snapToStep(0.424, 0.01)).toBe(0.42);
    expect(snapToStep(2, 2, 1)).toBe(3); // grid 1, 3, 5 — 2 is halfway, rounds up
    expect(snapToStep(0.30000000000000004, 0.1)).toBe(0.3);
  });
});

describe("clamp", () => {
  it("ignores missing bounds", () => {
    expect(clamp(5)).toBe(5);
    expect(clamp(-1, 0)).toBe(0);
    expect(clamp(9, undefined, 4)).toBe(4);
  });
});

describe("scrubValue", () => {
  it("moves one step per 2px by default", () => {
    expect(scrubValue(0.5, 10, { step: 0.01 })).toBe(0.55);
    expect(scrubValue(10, -6, { step: 1 })).toBe(7);
  });

  it("does not move before a full step of travel", () => {
    expect(scrubValue(1, 1, { step: 1 })).toBe(1);
    expect(scrubValue(1, -1, { step: 1 })).toBe(1);
  });

  it("is free of floating-point noise", () => {
    expect(scrubValue(0.1, 4, { step: 0.1 })).toBe(0.3);
    expect(scrubValue(0.7, 2, { step: 0.1 })).toBe(0.8);
  });

  it("clamps to the range", () => {
    expect(scrubValue(0.99, 100, { step: 0.01, minValue: 0, maxValue: 1 })).toBe(1);
    expect(scrubValue(0.02, -100, { step: 0.01, minValue: 0, maxValue: 1 })).toBe(0);
  });

  it("is 10x faster with shift (coarse) and 10x slower with alt (fine)", () => {
    expect(scrubValue(0, 4, { step: 1, mode: "coarse" })).toBe(20);
    expect(scrubValue(0, 20, { step: 1, mode: "fine" })).toBe(1);
    expect(scrubValue(0, 19, { step: 1, mode: "fine" })).toBe(0);
  });

  it("stays on the grid anchored at minValue", () => {
    expect(scrubValue(1, 2, { step: 2, minValue: 1 })).toBe(3);
    expect(scrubValue(0.05, 2, { step: 0.05, minValue: 0.05, maxValue: 20 })).toBe(0.1);
  });

  it("snaps an off-grid start before moving", () => {
    expect(scrubValue(0.424, 2, { step: 0.01 })).toBe(0.43);
  });

  it("starts an empty (NaN) field from minValue, else 0", () => {
    expect(scrubValue(Number.NaN, 4, { step: 1, minValue: 10 })).toBe(12);
    expect(scrubValue(Number.NaN, 4, { step: 1 })).toBe(2);
  });

  it("treats a missing or invalid step as 1 and pixelsPerStep as 2", () => {
    expect(scrubValue(0, 4)).toBe(2);
    expect(scrubValue(0, 4, { step: 0, pixelsPerStep: -1 })).toBe(2);
    expect(scrubValue(0, 4, { pixelsPerStep: 4 })).toBe(1);
  });
});

describe("scrubModeFromModifiers", () => {
  it("maps shift to coarse and alt to fine; shift wins", () => {
    expect(scrubModeFromModifiers({ shiftKey: false, altKey: false })).toBe("normal");
    expect(scrubModeFromModifiers({ shiftKey: true, altKey: false })).toBe("coarse");
    expect(scrubModeFromModifiers({ shiftKey: false, altKey: true })).toBe("fine");
    expect(scrubModeFromModifiers({ shiftKey: true, altKey: true })).toBe("coarse");
  });
});
