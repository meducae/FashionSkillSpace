import { describe, expect, it } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { applyPatch, createInitialState, diffStates } from "@/lib/design-state";
import { countItems, describeChanges, noteFromChanges, summarizeChanges, type DescribeContext, type NoteFormat, type SummaryFormat } from "./describe";

const HASH = "e".repeat(64);
const PARTS: Record<string, [string, number]> = {
  "p0-shell": ["Shell", 0],
  "p2-collar": ["Collar", 2],
  "p10-lining": ["Lining", 10],
};
const FABRICS: Record<string, string> = { "wool-gabardine": "Wool gabardine", "silk-satin": "Silk satin" };

const ctx: DescribeContext = {
  partName: (id) => PARTS[id]?.[0] ?? null,
  partOrder: (id) => PARTS[id]?.[1] ?? 999,
  fabric: (id) => (FABRICS[id] ? { name: FABRICS[id]!, thumbnail: `/library/${id}.webp`, category: "silk" } : null),
  assetName: (id) => ({ bag: "Leather tote" })[id] ?? null,
  accessoryAssetId: () => "bag",
};

function before(): DesignState {
  const s = createInitialState({ assetId: "dress", blobHash: HASH });
  s.parts["p0-shell"] = { material: "wool-gabardine", color: "#1c1c1c" };
  s.parts["p10-lining"] = { color: "#cccccc" };
  return s;
}

describe("describeChanges", () => {
  const after = applyPatch(before(), [
    { op: "set_part", partId: "p0-shell", set: { material: "silk-satin", color: "#6b1e2e" } },
    { op: "set_part", partId: "p2-collar", set: { color: "#f4efe6", visible: false } },
    { op: "clear_part", partId: "p10-lining", fields: ["color"] },
    { op: "set_presentation", set: { environment: "evening", exposure: 1.25 } },
  ]);
  const groups = describeChanges(diffStates(before(), after), ctx);

  it("groups by part in garment order (manifest index, not string order), then presentation", () => {
    expect(groups.map((g) => g.key)).toEqual(["part:p0-shell", "part:p2-collar", "part:p10-lining", "presentation"]);
    expect(groups[0]!.subjectName).toBe("Shell");
    expect(countItems(groups)).toBe(7);
  });

  it("renders fabrics and colours as chips, cleared fields as unset, visibility as boolean", () => {
    const shell = groups[0]!.items;
    expect(shell[0]).toMatchObject({
      field: "material",
      from: { type: "fabric", name: "Wool gabardine" },
      to: { type: "fabric", name: "Silk satin", thumbnail: "/library/silk-satin.webp" },
    });
    expect(shell[1]).toMatchObject({ field: "color", from: { type: "colour", hex: "#1c1c1c" }, to: { type: "colour", hex: "#6b1e2e" } });
    const collar = groups[1]!.items;
    expect(collar.find((i) => i.field === "visible")).toMatchObject({
      from: { type: "boolean", value: true },
      to: { type: "boolean", value: false },
    });
    expect(groups[2]!.items[0]).toMatchObject({ field: "color", to: { type: "unset" } });
  });

  it("names brief palette colours in fashion words", () => {
    const named = describeChanges(diffStates(before(), after), { ...ctx, colourName: (hex) => (hex === "#6b1e2e" ? "Oxblood" : null) });
    expect(named[0]!.items[1]).toMatchObject({ to: { type: "colour", hex: "#6b1e2e", name: "Oxblood" } });
  });

  it("summarizes in plain words for credits and design notes", () => {
    const fmt: SummaryFormat = {
      field: (f) => ({ material: "fabric", color: "colour", visible: "visible", environment: "light", exposure: "exposure" })[f as string] ?? f,
      scope: (s) => (s === "presentation" ? "Presentation" : s),
      value: (v) =>
        v.type === "fabric" ? v.name : v.type === "colour" ? v.hex : v.type === "boolean" ? (v.value ? "on" : "off") : v.type === "unset" ? "as authored" : v.type === "environment" ? v.preset : v.type === "factor" ? `×${v.value}` : "",
      join: (subject, parts) => `${subject}: ${parts.join(", ")}`,
      arrow: "→",
      separator: "; ",
    };
    expect(summarizeChanges(groups, fmt)).toBe(
      "Shell: fabric → Silk satin, colour → #6b1e2e; Collar: colour → #f4efe6, visible → off; Lining: colour → as authored; Presentation: light → evening, exposure → ×1.25",
    );
    expect(summarizeChanges(groups, fmt, 40)).toHaveLength(40);
  });

  it("expands accessory part edits with the accessory part as qualifier", () => {
    const a = createInitialState({ assetId: "dress", blobHash: HASH });
    a.accessories.push({
      id: "acc-1",
      assetId: "bag",
      blobHash: HASH,
      transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 },
      parts: {},
      visible: true,
    });
    const b = structuredClone(a);
    b.accessories[0]!.parts = { "p0-strap": { color: "#3a2a1a" } };
    const [g] = describeChanges(diffStates(a, b), { ...ctx, accessoryPartName: () => "Strap" });
    expect(g).toMatchObject({ scope: "accessory", subjectName: "Leather tote" });
    expect(g!.items).toEqual([
      expect.objectContaining({ field: "color", qualifier: "Strap", to: { type: "colour", hex: "#3a2a1a", name: null } }),
    ]);
  });
});

describe("noteFromChanges (the default design note)", () => {
  const fmt: NoteFormat = {
    subject: (g) => g.subjectName ?? g.scope,
    specLabel: (path) => ({ neckline: "Collar and neckline", "body.length": "Body length" })[path] ?? path,
    field: (f) => ({ roughness: "Matte", visible: "Visible", environment: "Scene", exposure: "Light" })[f as string] ?? String(f),
    value: (v) =>
      v.type === "colour" ? (v.name ?? v.hex.toUpperCase()) : v.type === "fabric" ? v.name : v.type === "percent" ? `${Math.round(v.value * 100)}%` : v.type === "unset" ? "Original" : v.type === "boolean" ? (v.value ? "on" : "off") : "…",
    item: (part, from, to) => `${part}: ${from} → ${to}`,
    itemField: (part, field, from, to) => `${part}, ${field}: ${from} → ${to}`,
    more: (n) => `and ${n} more ${n === 1 ? "change" : "changes"}`,
  };

  it("names fabric and colour by value, other fields by field, and caps the list at three", () => {
    const after = applyPatch(before(), [
      { op: "set_part", partId: "p0-shell", set: { material: "silk-satin", roughness: 0.8 } },
      { op: "set_part", partId: "p2-collar", set: { color: "#f4efe6" } },
    ]);
    const groups = describeChanges(diffStates(before(), after), ctx);
    expect(noteFromChanges(groups, fmt)).toBe("Shell: Wool gabardine → Silk satin; Shell, Matte: Original → 80%; Collar: Original → #F4EFE6");
  });

  it("adds the rest as a count", () => {
    const after = applyPatch(before(), [
      { op: "set_part", partId: "p0-shell", set: { material: "silk-satin", color: "#6b1e2e" } },
      { op: "set_part", partId: "p2-collar", set: { color: "#f4efe6", visible: false } },
    ]);
    const note = noteFromChanges(describeChanges(diffStates(before(), after), ctx), fmt);
    expect(note.split("; ")).toHaveLength(4);
    expect(note.endsWith("and 1 more change")).toBe(true);
  });

  it("is empty when nothing changed", () => {
    expect(noteFromChanges([], fmt)).toBe("");
  });
});

describe("spec changes (created garments)", () => {
  it("describes a spec field by its own name and its values", () => {
    const groups = describeChanges(
      [
        { scope: "garment", path: "neckline", from: "stand", to: "shirt-collar" },
        { scope: "garment", path: "body.length", from: 68, to: 72 },
      ],
      ctx,
    );
    expect(groups.map((g) => g.scope)).toEqual(["garment"]);
    expect(groups[0]!.items.map((i) => [i.field, i.qualifier])).toEqual([
      ["spec", "neckline"],
      ["spec", "body.length"],
    ]);
    const fmt: NoteFormat = {
      subject: (g) => g.scope,
      specLabel: (path) => ({ neckline: "Collar and neckline", "body.length": "Body length" })[path] ?? path,
      field: (f) => String(f),
      value: (v) => (v.type === "spec" ? String(v.value) : "…"),
      item: (part, from, to) => `${part}: ${from} → ${to}`,
      itemField: (part, field, from, to) => `${part}, ${field}: ${from} → ${to}`,
      more: (n) => `and ${n} more`,
    };
    expect(noteFromChanges(groups, fmt)).toBe("Collar and neckline: stand → shirt-collar; Body length: 68 → 72");
  });
});

describe("created garments", () => {
  it("names the design change, not the regenerated base it caused", () => {
    const groups = describeChanges(
      [
        { scope: "base", field: "asset", from: "a1", to: "a2" },
        { scope: "garment", path: "neckline", from: "shirt-collar", to: "stand" },
      ],
      ctx,
    );
    expect(groups.map((g) => g.scope)).toEqual(["garment"]);
  });
});
