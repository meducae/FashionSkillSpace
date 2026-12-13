import { describe, expect, it } from "vitest";
import { displayPartName } from "./part-name";

describe("displayPartName", () => {
  it("turns identifier-like names into words", () => {
    expect(displayPartName("front-panel", "p3-front-panel")).toBe("Front panel");
    expect(displayPartName("button_detail", "x")).toBe("Button detail");
    expect(displayPartName("body", "p0-body")).toBe("Body");
  });
  it("keeps names a person wrote", () => {
    expect(displayPartName("Sleeve, left", "x")).toBe("Sleeve, left");
    expect(displayPartName("Waistband", "x")).toBe("Waistband");
    expect(displayPartName("Воротник", "x")).toBe("Воротник");
  });
  it("falls back to the id when the name is empty", () => {
    expect(displayPartName("", "p1-collar")).toBe("P1 collar");
    expect(displayPartName(undefined, "collar")).toBe("Collar");
  });
});

describe("displayPartName with a dictionary", () => {
  const uz = { body: "Asosiy qism", "front-panel": "Old boʻlak", shell: "Ust qavat" };
  it("uses the localised term by manifest name, then by id", () => {
    expect(displayPartName("front-panel", "p3-front-panel", uz)).toBe("Old boʻlak");
    expect(displayPartName("Shell", "shell", uz)).toBe("Ust qavat");
    expect(displayPartName("", "p0-body", uz)).toBe("Asosiy qism");
  });
  it("falls back to the humanised name and ignores inherited keys", () => {
    expect(displayPartName("hem-band", "p9-hem-band", uz)).toBe("Hem band");
    expect(displayPartName("constructor", "x", uz)).toBe("Constructor");
  });
});
