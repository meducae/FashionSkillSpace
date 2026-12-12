/**
 * Deterministic, language-neutral rendering of design-state changes and part overrides for prompts:
 * ids become names (part names from the asset manifest, fabric names in the requester's locale), values
 * become compact text. The model narrates; it never computes the diff. OWNER: atelier-ai.
 */
import type { FabricMaterial } from "@/contracts/asset";
import type { Locale } from "@/contracts/domain";
import type { PartOverride, PatternTransform, StateChange } from "@/contracts/design-state";

export interface NameLookup {
  part: (partId: string) => string;
  fabric: (fabricId: string) => FabricMaterial | undefined;
  accessory: (accessoryId: string) => string;
  locale: Locale;
}

export interface HumanChange {
  target: string;
  field: string;
  from: string;
  to: string;
}

function pattern(p: PatternTransform): string {
  return `scale ${p.scale}, rotation ${p.rotation}°, offset ${p.offset[0]}/${p.offset[1]}`;
}

export function describeValue(field: string, value: unknown, names: NameLookup): string {
  if (value === null || value === undefined) return "as authored";
  if (field === "material" && typeof value === "string") {
    const fabric = names.fabric(value);
    return fabric ? `${fabric.name[names.locale] || fabric.name.en} (${value})` : value;
  }
  if (field === "pattern" && typeof value === "object") return pattern(value as PatternTransform);
  if (typeof value === "boolean") return value ? "shown" : "hidden";
  if (typeof value === "number") return String(Math.round(value * 1000) / 1000);
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function humanizeChanges(changes: readonly StateChange[], names: NameLookup): HumanChange[] {
  return changes.map((c) => {
    switch (c.scope) {
      case "base":
        return { target: "base garment", field: "asset", from: c.from, to: c.to };
      case "part":
        return {
          target: `${names.part(c.partId)} (${c.partId})`,
          field: c.field === "material" ? "fabric" : c.field,
          from: describeValue(c.field, c.from, names),
          to: describeValue(c.field, c.to, names),
        };
      case "accessory": {
        const target = `${names.accessory(c.accessoryId)} (${c.accessoryId})`;
        if (c.field === "added") return { target, field: "accessory", from: "—", to: "added" };
        if (c.field === "removed") return { target, field: "accessory", from: "present", to: "removed" };
        if (c.field === "visible") return { target, field: "visible", from: describeValue("visible", c.from, names), to: describeValue("visible", c.to, names) };
        return { target, field: c.field, from: "previous", to: "changed" };
      }
      case "presentation":
        return {
          target: "presentation",
          field: c.field,
          from: describeValue(c.field, c.from, names),
          to: describeValue(c.field, c.to, names),
        };
    }
  });
}

/** The current look of one part, for the Creative Director context. */
export function describeOverride(override: PartOverride | undefined, names: NameLookup): Record<string, string> | null {
  if (!override || Object.keys(override).length === 0) return null;
  const out: Record<string, string> = {};
  for (const [field, value] of Object.entries(override)) {
    out[field === "material" ? "fabric" : field] = describeValue(field, value, names);
  }
  return out;
}
