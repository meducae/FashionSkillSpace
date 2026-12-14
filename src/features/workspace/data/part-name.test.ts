import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { displayPartName, partNamesFor } from "./part-name";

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

describe("a created garment speaks the builder's words", () => {
  // The real message files: the studio must name a created garment's parts exactly as /create does (garment.regions).
  const messagesOf = (locale: string) => ({
    workspace: JSON.parse(readFileSync(join(process.cwd(), "messages", locale, "workspace.json"), "utf8")),
    garment: JSON.parse(readFileSync(join(process.cwd(), "messages", locale, "garment.json"), "utf8")),
  });
  const REGIONS = ["sleeves", "sleeve-stripes", "side-panels", "hem-band", "trim", "lining", "hardware"];

  it.each(["en", "ru", "uz"])("names every region from garment.regions (%s)", (locale) => {
    const messages = messagesOf(locale);
    const names = partNamesFor(messages, true);
    for (const region of REGIONS) {
      // A generated part's name is its region; its id is the pipeline's.
      expect(displayPartName(region, `p7-${region}`, names)).toBe(messages.garment.regions[region]);
    }
  });

  it("keeps the atelier terms for library and imported garments", () => {
    const messages = messagesOf("uz");
    expect(displayPartName("trim", "trim", partNamesFor(messages, false))).toBe(messages.workspace.partNames.trim);
    expect(displayPartName("trim", "trim", partNamesFor(messages, true))).toBe("Jiyak"); // the lead's case: /create's word
  });
});
