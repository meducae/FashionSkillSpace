/**
 * Turn the deterministic diff (`diffStates` → StateChange[]) into human terms for people who think in
 * fabrics, colours and garment parts — not JSON paths. Pure: names are resolved through a context object,
 * labels are i18n keys resolved by the UI. The AI may narrate a diff; it never computes it.
 */
import type { FabricCategory } from "@/contracts/asset";
import type {
  EnvironmentPreset,
  PartOverride,
  PartOverrideField,
  PatternTransform,
  StateChange,
} from "@/contracts/design-state";

export type ValueView =
  | { type: "unset" }
  | { type: "colour"; hex: string; name?: string | null }
  | { type: "fabric"; id: string; name: string; thumbnail: string | null; category: FabricCategory | null }
  | { type: "percent"; value: number }
  | { type: "factor"; value: number }
  | { type: "boolean"; value: boolean }
  | { type: "pattern"; value: PatternTransform }
  | { type: "environment"; preset: EnvironmentPreset | string }
  | { type: "asset"; id: string; name: string }
  | { type: "placement" }
  | { type: "camera" }
  /** A created garment's spec value at `path` ("neckline", "body.length", "panels.yoke"; "" = the whole spec). */
  | { type: "spec"; path: string; value: unknown };

/** i18n key suffix under `workspace.changes.field.*`. */
export type ChangeField =
  | PartOverrideField
  | "asset"
  | "added"
  | "removed"
  | "placement"
  | "environment"
  | "exposure"
  | "background"
  | "mannequin"
  | "camera"
  /** A spec field of a created garment; the item's `qualifier` holds its path. */
  | "spec";

export interface ChangeItem {
  key: string;
  field: ChangeField;
  /** For accessory part edits: the accessory part's display name ("Upper", "Sole"). */
  qualifier: string | null;
  from: ValueView;
  to: ValueView;
}

export type ChangeScope = StateChange["scope"];

export interface ChangeGroup {
  key: string;
  scope: ChangeScope;
  /** Part id / accessory id; null for presentation and base. */
  subjectId: string | null;
  /** Resolved display name; null → the UI shows the scope label (e.g. "Presentation"). */
  subjectName: string | null;
  items: ChangeItem[];
}

export interface DescribeContext {
  partName(partId: string): string | null;
  /** Manifest order of a part (materialIndex) so groups follow the garment, not string order of ids. */
  partOrder?(partId: string): number;
  fabric(id: string): { name: string; thumbnail: string | null; category: FabricCategory | null } | null;
  assetName(assetId: string): string | null;
  /** Accessory display name in the "after" state (or "before" for removed ones). */
  accessoryAssetId(accessoryId: string): string | null;
  accessoryPartName?(accessoryId: string, partId: string): string | null;
  /** Name of a colour when it is one of the brief's named palette colours ("Brick terracotta"). */
  colourName?(hex: string): string | null;
}

const PERCENT_FIELDS = new Set<PartOverrideField>(["roughness", "metalness", "sheen", "sheenRoughness"]);

function partValue(field: PartOverrideField, value: unknown, ctx: DescribeContext): ValueView {
  if (field === "visible") return { type: "boolean", value: value === null || value === undefined ? true : !!value };
  if (value === null || value === undefined) return { type: "unset" };
  if (field === "material") {
    const id = String(value);
    const fabric = ctx.fabric(id);
    return {
      type: "fabric",
      id,
      name: fabric?.name ?? id,
      thumbnail: fabric?.thumbnail ?? null,
      category: fabric?.category ?? null,
    };
  }
  if (field === "color" || field === "sheenColor") {
    const hex = String(value).toLowerCase();
    return { type: "colour", hex, name: ctx.colourName?.(hex) ?? null };
  }
  if (PERCENT_FIELDS.has(field)) return { type: "percent", value: Number(value) };
  if (field === "pattern") return { type: "pattern", value: value as PatternTransform };
  return { type: "unset" };
}

function presentationValue(field: string, value: unknown): ValueView {
  if (value === null || value === undefined) return { type: "unset" };
  switch (field) {
    case "environment":
      return { type: "environment", preset: String(value) };
    case "exposure":
      return { type: "factor", value: Number(value) };
    case "background":
      return { type: "colour", hex: String(value).toLowerCase() };
    case "mannequin":
      return { type: "boolean", value: !!value };
    case "camera":
      return { type: "camera" };
    default:
      return { type: "unset" };
  }
}

function assetValue(assetId: unknown, ctx: DescribeContext): ValueView {
  if (assetId === null || assetId === undefined) return { type: "unset" };
  const id = String(assetId);
  return { type: "asset", id, name: ctx.assetName(id) ?? id };
}

const PART_FIELD_ORDER: Record<PartOverrideField, number> = {
  material: 0,
  color: 1,
  pattern: 2,
  roughness: 3,
  sheen: 4,
  sheenColor: 5,
  sheenRoughness: 6,
  metalness: 7,
  visible: 8,
};

/** Expand an accessory's `parts` change into per-part, per-field items. */
function accessoryPartItems(
  accessoryId: string,
  from: Record<string, PartOverride> | null,
  to: Record<string, PartOverride> | null,
  ctx: DescribeContext,
): ChangeItem[] {
  const a = from ?? {};
  const b = to ?? {};
  const items: ChangeItem[] = [];
  for (const partId of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    const pa = a[partId] ?? {};
    const pb = b[partId] ?? {};
    const fields = [...new Set([...Object.keys(pa), ...Object.keys(pb)])] as PartOverrideField[];
    fields.sort((x, y) => (PART_FIELD_ORDER[x] ?? 99) - (PART_FIELD_ORDER[y] ?? 99));
    for (const field of fields) {
      if (JSON.stringify(pa[field] ?? null) === JSON.stringify(pb[field] ?? null)) continue;
      items.push({
        key: `accessory:${accessoryId}:${partId}:${field}`,
        field,
        qualifier: ctx.accessoryPartName?.(accessoryId, partId) ?? partId,
        from: partValue(field, pa[field] ?? null, ctx),
        to: partValue(field, pb[field] ?? null, ctx),
      });
    }
  }
  return items;
}

const SCOPE_ORDER: Record<ChangeScope, number> = { base: 0, garment: 1, part: 2, accessory: 3, presentation: 4 };

/** Group deterministic changes by garment part / accessory / presentation, in garment order. */
export function describeChanges(changes: readonly StateChange[], ctx: DescribeContext): ChangeGroup[] {
  const groups = new Map<string, ChangeGroup>();
  const group = (key: string, init: () => Omit<ChangeGroup, "items" | "key">) => {
    let g = groups.get(key);
    if (!g) {
      g = { key, ...init(), items: [] };
      groups.set(key, g);
    }
    return g;
  };

  // A created garment's base is regenerated from its spec (D-023): when the spec changed, the new base is its
  // consequence, not a second change, so the list names the design change only.
  const specChanged = changes.some((c) => c.scope === "garment");
  for (const change of changes) {
    if (specChanged && change.scope === "base") continue;
    switch (change.scope) {
      case "base": {
        group("base", () => ({ scope: "base", subjectId: null, subjectName: null })).items.push({
          key: "base:asset",
          field: "asset",
          qualifier: null,
          from: assetValue(change.from, ctx),
          to: assetValue(change.to, ctx),
        });
        break;
      }
      case "part": {
        group(`part:${change.partId}`, () => ({
          scope: "part",
          subjectId: change.partId,
          subjectName: ctx.partName(change.partId),
        })).items.push({
          key: `part:${change.partId}:${change.field}`,
          field: change.field,
          qualifier: null,
          from: partValue(change.field, change.from, ctx),
          to: partValue(change.field, change.to, ctx),
        });
        break;
      }
      case "accessory": {
        const assetId =
          change.field === "added"
            ? String(change.to)
            : change.field === "removed"
              ? String(change.from)
              : ctx.accessoryAssetId(change.accessoryId);
        const g = group(`accessory:${change.accessoryId}`, () => ({
          scope: "accessory",
          subjectId: change.accessoryId,
          subjectName: assetId ? ctx.assetName(assetId) : null,
        }));
        if (change.field === "added" || change.field === "removed") {
          g.items.push({
            key: `accessory:${change.accessoryId}:${change.field}`,
            field: change.field,
            qualifier: null,
            from: change.field === "removed" ? assetValue(change.from, ctx) : { type: "unset" },
            to: change.field === "added" ? assetValue(change.to, ctx) : { type: "unset" },
          });
        } else if (change.field === "visible") {
          g.items.push({
            key: `accessory:${change.accessoryId}:visible`,
            field: "visible",
            qualifier: null,
            from: { type: "boolean", value: !!change.from },
            to: { type: "boolean", value: !!change.to },
          });
        } else if (change.field === "transform") {
          g.items.push({
            key: `accessory:${change.accessoryId}:placement`,
            field: "placement",
            qualifier: null,
            from: { type: "placement" },
            to: { type: "placement" },
          });
        } else {
          g.items.push(
            ...accessoryPartItems(
              change.accessoryId,
              change.from as Record<string, PartOverride> | null,
              change.to as Record<string, PartOverride> | null,
              ctx,
            ),
          );
        }
        break;
      }
      case "garment": {
        group("garment", () => ({ scope: "garment", subjectId: null, subjectName: null })).items.push({
          key: `garment:${change.path}`,
          field: "spec",
          qualifier: change.path,
          from: { type: "spec", path: change.path, value: change.from },
          to: { type: "spec", path: change.path, value: change.to },
        });
        break;
      }
      case "presentation": {
        group("presentation", () => ({ scope: "presentation", subjectId: null, subjectName: null })).items.push({
          key: `presentation:${change.field}`,
          field: change.field as ChangeField,
          qualifier: null,
          from: presentationValue(change.field, change.from),
          to: presentationValue(change.field, change.to),
        });
        break;
      }
    }
  }

  const out = [...groups.values()];
  for (const g of out) {
    if (g.scope === "part") g.items.sort((x, y) => PART_FIELD_ORDER[x.field as PartOverrideField] - PART_FIELD_ORDER[y.field as PartOverrideField]);
  }
  out.sort((a, b) => {
    if (a.scope !== b.scope) return SCOPE_ORDER[a.scope] - SCOPE_ORDER[b.scope];
    if (a.scope === "part" && ctx.partOrder) {
      const d = ctx.partOrder(a.subjectId!) - ctx.partOrder(b.subjectId!);
      if (d !== 0) return d;
    }
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  });
  return out;
}

export function countItems(groups: readonly ChangeGroup[]): number {
  return groups.reduce((n, g) => n + g.items.length, 0);
}

/* ------------------------------------------------------------------ */
/* Plain-text summary (credits, design-note drafts, toasts)            */
/* ------------------------------------------------------------------ */

export interface SummaryFormat {
  /** Label of a field, e.g. "fabric", "colour". */
  field(field: ChangeField): string;
  /** Label of a scope without subject name, e.g. "Presentation". */
  scope(scope: ChangeScope): string;
  value(value: ValueView): string;
  /** A spec path's name for created garments (optional: without it the path itself is shown). */
  specLabel?(path: string): string;
  /** e.g. (subject, "fabric → Silk satin") => "Shell: fabric → Silk satin" */
  join(subject: string, parts: string[]): string;
  arrow: string;
  separator: string;
}

/** One line per subject, e.g. "Shell: fabric → Silk satin, colour → #6b1e2e". Truncated to `max` characters. */
export function summarizeChanges(groups: readonly ChangeGroup[], fmt: SummaryFormat, max = 280): string {
  const lines = groups.map((g) => {
    const subject = g.subjectName ?? fmt.scope(g.scope);
    const parts = g.items.map((item) => {
      const label =
        item.field === "spec" ? (fmt.specLabel?.(item.qualifier ?? "") ?? item.qualifier ?? "") : item.qualifier ? `${item.qualifier} ${fmt.field(item.field)}` : fmt.field(item.field);
      if (item.field === "added" || item.field === "removed" || item.field === "placement" || item.field === "camera")
        return label;
      return `${label} ${fmt.arrow} ${fmt.value(item.to)}`;
    });
    return fmt.join(subject, parts);
  });
  const text = lines.join(fmt.separator);
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

export interface NoteFormat {
  /** The group's display name (part, accessory or scope label). */
  subject(group: ChangeGroup): string;
  /** A spec path's name ("Neckline", "Body length") for created garments. */
  specLabel(path: string): string;
  /** A field's label as shown in the change list ("Matte"). */
  field(field: ChangeField): string;
  value(view: ValueView): string;
  /** "{part}: {from} → {to}" — fabric and colour, where the value names the field. */
  item(part: string, from: string, to: string): string;
  /** "{part}, {field}: {from} → {to}" — every other field. */
  itemField(part: string, field: string, from: string, to: string): string;
  /** "and # more changes". */
  more(count: number): string;
}

/** Fields whose values already say what they are ("Concrete sand", "Wool bouclé"). */
const SELF_NAMED = new Set<ChangeField>(["material", "color"]);
/** Events without a from/to value. */
const EVENTS = new Set<ChangeField>(["added", "removed", "placement", "camera"]);

/**
 * The default design note when a version is saved (UX v3: the note is optional and starts from what changed).
 * Deterministic: built from the diff, never from the AI. At most `max` items, then "and N more changes".
 */
export function noteFromChanges(groups: readonly ChangeGroup[], fmt: NoteFormat, max = 3): string {
  const items = groups.flatMap((g) => g.items.map((item) => ({ g, item })));
  const shown = items.slice(0, max).map(({ g, item }) => {
    if (item.field === "spec") return fmt.item(fmt.specLabel(item.qualifier ?? ""), fmt.value(item.from), fmt.value(item.to));
    const subject = item.qualifier ? `${fmt.subject(g)} ${item.qualifier}` : fmt.subject(g);
    if (EVENTS.has(item.field)) return `${subject}: ${fmt.field(item.field).toLocaleLowerCase()}`;
    const from = fmt.value(item.from);
    const to = fmt.value(item.to);
    return SELF_NAMED.has(item.field) ? fmt.item(subject, from, to) : fmt.itemField(subject, fmt.field(item.field), from, to);
  });
  const rest = items.length - shown.length;
  return rest > 0 ? `${shown.join("; ")}; ${fmt.more(rest)}` : shown.join("; ");
}
