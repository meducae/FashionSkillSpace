import { describe, expect, it } from "vitest";
import { dragHeight, pickSnap, releaseVelocity, resolveSnaps, sheetGeometry } from "./sheet-math";

describe("resolveSnaps", () => {
  it("maps fractions, pixels and content, keeping the given order", () => {
    expect(resolveSnaps([0.38, 0.88], 800, 780, 300)).toEqual([304, 704]);
    expect(resolveSnaps([160, "content"], 800, 780, 420)).toEqual([160, 420]);
  });

  it("clamps every snap to the available height (e.g. above the keyboard)", () => {
    expect(resolveSnaps([0.38, 0.88, "content"], 800, 400, 900)).toEqual([304, 400, 400]);
  });

  it("never goes below zero", () => {
    expect(resolveSnaps([-20], 800, 780, 0)).toEqual([0]);
  });
});

describe("pickSnap", () => {
  const snaps = [300, 700];

  it("settles on the nearest snap when released slowly", () => {
    expect(pickSnap(480, 0, snaps, true)).toBe(0);
    expect(pickSnap(520, 0, snaps, true)).toBe(1);
  });

  it("follows a fling in its direction", () => {
    expect(pickSnap(420, 1.2, snaps, true)).toBe(1);
    expect(pickSnap(600, -1.2, snaps, true)).toBe(0);
  });

  it("dismisses when pulled or flung well below the lowest snap", () => {
    expect(pickSnap(140, 0, snaps, true)).toBe(-1);
    expect(pickSnap(280, -0.6, snaps, true)).toBe(-1);
  });

  it("never dismisses a sheet that cannot be dismissed", () => {
    expect(pickSnap(60, -2, snaps, false)).toBe(0);
  });

  it("returns -1 with no snaps", () => {
    expect(pickSnap(100, 0, [], true)).toBe(-1);
  });
});

describe("dragHeight", () => {
  const snaps = [300, 700];

  it("tracks the finger between snaps", () => {
    expect(dragHeight(500, snaps, 780, true)).toBe(500);
  });

  it("damps movement past the highest snap and caps it at the available height", () => {
    expect(dragHeight(740, snaps, 780, true)).toBe(710);
    expect(dragHeight(2000, snaps, 780, true)).toBe(780);
  });

  it("damps movement below the lowest snap only when not dismissible", () => {
    expect(dragHeight(200, snaps, 780, true)).toBe(200);
    expect(dragHeight(200, snaps, 780, false)).toBe(275);
  });
});

describe("releaseVelocity", () => {
  it("measures px/ms over the last 100 ms, positive when moving up", () => {
    const samples = [
      { t: 0, y: 500 },
      { t: 150, y: 480 },
      { t: 200, y: 440 },
      { t: 250, y: 400 },
    ];
    expect(releaseVelocity(samples)).toBeCloseTo(0.8, 5);
  });

  it("is zero without movement samples", () => {
    expect(releaseVelocity([{ t: 0, y: 10 }])).toBe(0);
  });
});

describe("sheetGeometry", () => {
  const base = { safeTop: 0, topGap: 12, gap: 8, layoutHeight: 844 };

  it("portal, no keyboard: the whole viewport", () => {
    expect(sheetGeometry({ ...base, portal: true, visual: { offsetTop: 0, height: 844, scale: 1 } })).toEqual({
      container: 844,
      inset: 0,
      available: 824,
    });
  });

  it("portal, keyboard open: rises above it and shrinks", () => {
    const g = sheetGeometry({ ...base, portal: true, visual: { offsetTop: 0, height: 500, scale: 1 } });
    expect(g.inset).toBe(344);
    expect(g.available).toBe(480);
  });

  it("portal, keyboard open and the visual viewport scrolled: keeps clear of the hidden top", () => {
    const g = sheetGeometry({ ...base, portal: true, visual: { offsetTop: 100, height: 400, scale: 1 } });
    expect(g.inset).toBe(344);
    expect(g.available).toBe(844 - 344 - 100 - 20);
  });

  it("ignores pinch-zoom and small browser-UI changes", () => {
    expect(sheetGeometry({ ...base, portal: true, visual: { offsetTop: 0, height: 400, scale: 2 } }).inset).toBe(0);
    expect(sheetGeometry({ ...base, portal: true, visual: { offsetTop: 0, height: 790, scale: 1 } }).inset).toBe(0);
  });

  it("portal: respects the top safe area", () => {
    expect(sheetGeometry({ ...base, safeTop: 47, portal: true, visual: { offsetTop: 0, height: 844, scale: 1 } }).available).toBe(
      844 - 47 - 20,
    );
  });

  it("inline: heights refer to the container, which may extend below the fold without lifting the sheet", () => {
    const g = sheetGeometry({
      ...base,
      portal: false,
      visual: { offsetTop: 0, height: 844, scale: 1 },
      container: { top: 600, bottom: 1320, height: 720 },
    });
    expect(g).toEqual({ container: 720, inset: 0, available: 700 });
  });

  it("inline: a full-screen container lifts the sheet above the keyboard", () => {
    const g = sheetGeometry({
      ...base,
      portal: false,
      visual: { offsetTop: 0, height: 500, scale: 1 },
      container: { top: 0, bottom: 844, height: 844 },
    });
    expect(g.inset).toBe(344);
    expect(g.available).toBe(844 - 344 - 20);
  });

  it("inline: a container that ends above the keyboard is not lifted", () => {
    const g = sheetGeometry({
      ...base,
      portal: false,
      visual: { offsetTop: 0, height: 500, scale: 1 },
      container: { top: 0, bottom: 420, height: 420 },
    });
    expect(g.inset).toBe(0);
  });
});
