import { describe, expect, it } from "vitest";
import { isNavKey, nextNavItem, type NavItem } from "./roving";

// Line: V1 V2 V3 (cols 0–2) + working copy (col 5); Indigo: V4 (col 3); City: V5 (col 4).
const items: NavItem[] = [
  { key: "v1", lane: 0, col: 0 },
  { key: "v3", lane: 0, col: 2 },
  { key: "v2", lane: 0, col: 1 },
  { key: "working", lane: 0, col: 5 },
  { key: "v4", lane: 1, col: 3 },
  { key: "v5", lane: 2, col: 4 },
];
const to = (from: string, key: Parameters<typeof nextNavItem>[2]) => nextNavItem(items, from, key)?.key ?? null;

describe("filmstrip roving focus", () => {
  it("moves along a lane in column order and stops at the ends", () => {
    expect(to("v1", "ArrowRight")).toBe("v2");
    expect(to("v3", "ArrowRight")).toBe("working");
    expect(to("working", "ArrowRight")).toBeNull();
    expect(to("v2", "ArrowLeft")).toBe("v1");
    expect(to("v1", "ArrowLeft")).toBeNull();
  });

  it("jumps to the ends of the lane with Home and End", () => {
    expect(to("v2", "Home")).toBe("v1");
    expect(to("v2", "End")).toBe("working");
    expect(to("v1", "Home")).toBeNull();
  });

  it("moves between lanes to the nearest column", () => {
    expect(to("v3", "ArrowDown")).toBe("v4");
    expect(to("v4", "ArrowDown")).toBe("v5");
    expect(to("v5", "ArrowDown")).toBeNull();
    expect(to("v4", "ArrowUp")).toBe("v3");
    expect(to("v1", "ArrowUp")).toBeNull();
  });

  it("skips lanes without cards", () => {
    const sparse: NavItem[] = [
      { key: "a", lane: 0, col: 0 },
      { key: "c", lane: 2, col: 1 },
    ];
    expect(nextNavItem(sparse, "a", "ArrowDown")?.key).toBe("c");
    expect(nextNavItem(sparse, "c", "ArrowUp")?.key).toBe("a");
  });

  it("ignores unknown cards and other keys", () => {
    expect(to("nope", "ArrowRight")).toBeNull();
    expect(isNavKey("Enter")).toBe(false);
    expect(isNavKey("End")).toBe(true);
  });
});
