/**
 * The anatomy editor's model (pure): which zone a region belongs to, what a zone offers for the garment type
 * (choices from GARMENT_RULES, measures in cm with named stops), why an option is unavailable (garmentIssues), and
 * how a change is applied. No React, no drawing: the UI and its tests sit on top of this. See D-023.
 */
import {
  GARMENT_RULES,
  PANELS,
  SPEC_RANGES,
  garmentIssues,
  normalizeGarmentSpec,
  type GarmentIssueCode,
  type GarmentRegion,
  type GarmentSpec,
  type PanelKey,
} from "@/contracts/garment";

/** The editor's sections. A region on the flat (or the 3D garment) opens the zone it belongs to. */
export const ZONES = ["body", "neckline", "sleeves", "closure", "pockets", "hem", "panels"] as const;
export type Zone = (typeof ZONES)[number];

const ZONE_OF_REGION: Record<GarmentRegion, Zone> = {
  body: "body",
  lining: "body",
  yoke: "panels",
  "side-panels": "panels",
  "sleeve-stripes": "panels",
  trim: "panels",
  sleeves: "sleeves",
  cuffs: "sleeves",
  collar: "neckline",
  hood: "neckline",
  lapels: "neckline",
  placket: "closure",
  hardware: "closure",
  pockets: "pockets",
  "hem-band": "hem",
};

export const zoneOf = (region: GarmentRegion): Zone => ZONE_OF_REGION[region];

/** The regions of `regions` (what this spec produces) that belong to a zone: the ones to highlight on the flat. */
export function regionsOfZone(zone: Zone, regions: readonly GarmentRegion[]): GarmentRegion[] {
  return regions.filter((r) => zoneOf(r) === zone);
}

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

export type ChoicePath = "neckline" | "closure" | "hem" | "sleeve.cuff" | "pockets.chest" | "pockets.hip";

export interface ChoiceGroup {
  path: ChoicePath;
  /** In the type's order (its first value is the type's natural one). */
  values: readonly string[];
}

/* ------------------------------------------------------------------ */
/* Measures (cm) with named stops                                      */
/* ------------------------------------------------------------------ */

export type MeasurePath = "body.length" | "body.ease" | "body.flare" | "body.shoulderDrop" | "sleeve.length" | "sleeve.width";

export interface Stop {
  /** i18n key under garment.stops.<measure>. */
  key: string;
  value: number;
}

export interface Measure {
  path: MeasurePath;
  min: number;
  max: number;
  step: number;
  /** Named stops inside [min, max], ascending. */
  stops: Stop[];
}

/** Named positions on each measure (cm). Those outside a type's range are not shown for it. */
export const STOPS: Record<MeasurePath, Stop[]> = {
  "body.length": [
    { key: "cropped", value: 45 },
    { key: "waist", value: 55 },
    { key: "hip", value: 68 },
    { key: "thigh", value: 80 },
    { key: "knee", value: 100 },
    { key: "midi", value: 115 },
  ],
  "body.ease": [
    { key: "fitted", value: 6 },
    { key: "regular", value: 12 },
    { key: "relaxed", value: 20 },
    { key: "oversized", value: 32 },
  ],
  "body.flare": [
    { key: "tapered", value: -6 },
    { key: "straight", value: 0 },
    { key: "aLine", value: 12 },
    { key: "full", value: 28 },
  ],
  "body.shoulderDrop": [
    { key: "setIn", value: 0 },
    { key: "natural", value: 3 },
    { key: "dropped", value: 8 },
    { key: "extended", value: 12 },
  ],
  "sleeve.length": [
    { key: "sleeveless", value: 0 },
    { key: "cap", value: 8 },
    { key: "short", value: 22 },
    { key: "elbow", value: 35 },
    { key: "threeQuarter", value: 48 },
    { key: "long", value: 62 },
  ],
  "sleeve.width": [
    { key: "slim", value: 4 },
    { key: "regular", value: 9 },
    { key: "wide", value: 18 },
  ],
};

/** The stop a value sits on (within half a step), for the slider's "Hip · 68 cm" reading. */
export function stopAt(measure: Measure, value: number): Stop | null {
  return measure.stops.find((s) => Math.abs(s.value - value) <= measure.step / 2) ?? null;
}

function measure(path: MeasurePath, [min, max]: readonly [number, number], step = 0.5): Measure {
  return { path, min, max, step, stops: STOPS[path].filter((s) => s.value >= min && s.value <= max) };
}

/* ------------------------------------------------------------------ */
/* What a zone offers                                                  */
/* ------------------------------------------------------------------ */

export interface ZoneContent {
  measures: Measure[];
  choices: ChoiceGroup[];
  /** Panel toggles (zone "panels" only). */
  panels: PanelKey[];
}

const hasSleeves = (spec: GarmentSpec) => GARMENT_RULES[spec.type].sleeveLength[1] > 0;

export function zoneContent(zone: Zone, spec: GarmentSpec): ZoneContent {
  const rule = GARMENT_RULES[spec.type];
  const out: ZoneContent = { measures: [], choices: [], panels: [] };
  const choice = (path: ChoicePath, values: readonly string[]) => {
    if (values.length > 1) out.choices.push({ path, values });
  };
  switch (zone) {
    case "body":
      out.measures.push(
        measure("body.length", rule.length),
        measure("body.ease", SPEC_RANGES.ease),
        measure("body.flare", SPEC_RANGES.flare),
        measure("body.shoulderDrop", SPEC_RANGES.shoulderDrop),
      );
      break;
    case "neckline":
      choice("neckline", rule.necklines);
      break;
    case "sleeves":
      if (hasSleeves(spec)) {
        out.measures.push(measure("sleeve.length", rule.sleeveLength));
        if (spec.sleeve.length > 0) out.measures.push(measure("sleeve.width", SPEC_RANGES.sleeveWidth));
        // Cuffs stay when the sleeves are taken off: their options are disabled with the reason ("Cuffs need sleeves.").
        choice("sleeve.cuff", rule.cuffs);
      }
      break;
    case "closure":
      choice("closure", rule.closures);
      break;
    case "pockets":
      choice("pockets.chest", rule.chestPockets);
      choice("pockets.hip", rule.hipPockets);
      break;
    case "hem":
      choice("hem", rule.hems);
      break;
    case "panels":
      // Likewise the sleeve stripe (disabled with its reason); only a type that never has sleeves drops it.
      out.panels = PANELS.filter((p) => rule.panels.includes(p) && (p !== "sleeveStripe" || hasSleeves(spec)));
      break;
  }
  return out;
}

/** Zones with something to decide for this garment (a T-shirt has no closure to choose, a vest no sleeves). */
export function zonesFor(spec: GarmentSpec): Zone[] {
  return ZONES.filter((z) => {
    const c = zoneContent(z, spec);
    return c.measures.length > 0 || c.choices.length > 0 || c.panels.length > 0;
  });
}

/* ------------------------------------------------------------------ */
/* Applying a change                                                   */
/* ------------------------------------------------------------------ */

type SpecPath = ChoicePath | MeasurePath | `panels.${PanelKey}`;

export function getAt(spec: GarmentSpec, path: SpecPath): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], spec);
}

/** A new spec with one value changed (no normalisation). */
export function setAt(spec: GarmentSpec, path: SpecPath, value: unknown): GarmentSpec {
  const next = structuredClone(spec) as unknown as Record<string, Record<string, unknown>>;
  const [a, b] = path.split(".") as [string, string | undefined];
  if (b === undefined) (next as Record<string, unknown>)[a] = value;
  else next[a] = { ...next[a], [b]: value };
  return next as unknown as GarmentSpec;
}

const issueKey = (i: { code: string; path: string }) => `${i.code}@${i.path}`;

/**
 * Whether picking `value` at `path` keeps the garment buildable. Returns the first problem the choice would create
 * (its code is the reason shown on the disabled option); the current value is always available.
 */
export function choiceProblem(spec: GarmentSpec, path: ChoicePath | `panels.${PanelKey}`, value: unknown): GarmentIssueCode | null {
  if (getAt(spec, path) === value) return null;
  const before = new Set(garmentIssues(spec).map(issueKey));
  const created = garmentIssues(setAt(spec, path, value)).filter((i) => !before.has(issueKey(i)));
  return created[0]?.code ?? null;
}

/**
 * A measure change: the value is clamped to the type's range and cross rules resolve themselves (sleeveless drops the
 * cuff and the sleeve stripe; a hem too short for a curve becomes straight). The result has no issues.
 */
export function applyMeasure(spec: GarmentSpec, path: MeasurePath, value: number): GarmentSpec {
  return normalizeGarmentSpec(setAt(spec, path, value));
}

/** A choice or panel change; callers only offer it when `choiceProblem` is null. */
export function applyChoice(spec: GarmentSpec, path: ChoicePath | `panels.${PanelKey}`, value: unknown): GarmentSpec {
  return setAt(spec, path, value);
}

/** The spec an option's thumbnail shows: the current design with that option, made buildable. */
export function withOption(spec: GarmentSpec, path: SpecPath, value: unknown): GarmentSpec {
  return normalizeGarmentSpec(setAt(spec, path, value));
}

/* ------------------------------------------------------------------ */
/* History (undo / redo over the spec)                                 */
/* ------------------------------------------------------------------ */

export interface SpecHistory {
  past: GarmentSpec[];
  future: GarmentSpec[];
}

export const emptyHistory = (): SpecHistory => ({ past: [], future: [] });

const MAX_HISTORY = 100;

/** Record a committed change from `current` (the spec before it). */
export function pushHistory(h: SpecHistory, current: GarmentSpec): SpecHistory {
  return { past: [...h.past, current].slice(-MAX_HISTORY), future: [] };
}

export function undoHistory(h: SpecHistory, current: GarmentSpec): { history: SpecHistory; spec: GarmentSpec } | null {
  const prev = h.past[h.past.length - 1];
  if (!prev) return null;
  return { history: { past: h.past.slice(0, -1), future: [current, ...h.future] }, spec: prev };
}

export function redoHistory(h: SpecHistory, current: GarmentSpec): { history: SpecHistory; spec: GarmentSpec } | null {
  const next = h.future[0];
  if (!next) return null;
  return { history: { past: [...h.past, current], future: h.future.slice(1) }, spec: next };
}
