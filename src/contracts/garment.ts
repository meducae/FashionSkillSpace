/**
 * GarmentSpec — a designer's decisions for a garment created in ATELIER 3D ("Create a design").
 *
 * It is the source of truth for the garment's 2D flats, its generated 3D base (src/garment builds the GLB
 * deterministically from the spec) and its versions (DesignState.garment). This is PARAMETRIC garment creation:
 * one construction family (upper-body garments: a body block with ease, length and flare; sleeves; a neckline or
 * collar; a closure; pockets; contrast panels) — not AI 3D generation and not cloth simulation. Measurements are in
 * centimetres on one base block (unisex M), not graded patterns. See docs/decisions.md D-023.
 *
 * Every field changes the generated geometry and the flats (and is written into the design specification).
 * Materials and colours are NOT here: they stay in DesignState.parts, keyed by the generated parts, so the studio,
 * versions, reviews and AI work on created garments exactly as on library and imported ones.
 *
 * OWNER: lead. Other sessions import; request changes from the lead.
 */
import { z } from "zod";

export const GARMENT_SPEC_VERSION = 1 as const;

/** Garment types the engine builds well. Each is a preset plus the options that make sense for it (GARMENT_RULES). */
export const GARMENT_TYPES = ["tshirt", "shirt", "hoodie", "jacket", "coat", "chapan", "vest"] as const;
export type GarmentType = (typeof GARMENT_TYPES)[number];

export const NECKLINES = ["crew", "v-neck", "collarless", "stand", "shirt-collar", "hood", "lapel"] as const;
export type Neckline = (typeof NECKLINES)[number];
/** Front fastening. "wrap": the fronts overlap and tie (chapan, wrap coat); "none": a pullover or an open front. */
export const CLOSURES = ["none", "zip", "buttons", "wrap"] as const;
export type Closure = (typeof CLOSURES)[number];
/** "curved": shirt-tail hem; "rib": a knitted band (hoodie, bomber); "split": side vents. */
export const HEMS = ["straight", "curved", "rib", "split"] as const;
export type Hem = (typeof HEMS)[number];
export const CUFFS = ["none", "band", "rib", "turn-up"] as const;
export type Cuff = (typeof CUFFS)[number];
export const CHEST_POCKETS = ["none", "patch", "welt"] as const;
export type ChestPocket = (typeof CHEST_POCKETS)[number];
export const HIP_POCKETS = ["none", "patch", "welt", "kangaroo"] as const;
export type HipPocket = (typeof HIP_POCKETS)[number];
/** Optional construction panels: each becomes its own region, so it can take its own fabric (e.g. adras panels). */
export const PANELS = ["yoke", "side", "sleeveStripe", "edgeTrim"] as const;
export type PanelKey = (typeof PANELS)[number];

/** Ranges (cm) the generator supports for every type; GARMENT_RULES narrows them per type. */
export const SPEC_RANGES = {
  /** Body length from the high point of the shoulder to the hem at centre back. */
  length: [38, 125],
  /** Ease added to the base block's 96 cm chest (fitted ≈ 6, regular ≈ 12, relaxed ≈ 20, oversized ≈ 32). */
  ease: [0, 44],
  /** Hem circumference minus the garment's chest circumference (negative: tapered, positive: A-line). */
  flare: [-8, 40],
  /** How far the shoulder seam drops down the arm (0: set-in sleeve, 8+: dropped shoulder). */
  shoulderDrop: [0, 14],
  /** Sleeve length from the shoulder point; 0 = sleeveless. */
  sleeveLength: [0, 70],
  /** Ease at the bicep (slim ≈ 4, regular ≈ 9, wide ≈ 18). */
  sleeveWidth: [2, 24],
} as const satisfies Record<string, readonly [number, number]>;

const cm = (range: readonly [number, number]) => z.number().finite().min(range[0]).max(range[1]);

export const garmentSpecSchema = z
  .object({
    v: z.literal(GARMENT_SPEC_VERSION),
    type: z.enum(GARMENT_TYPES),
    body: z
      .object({
        length: cm(SPEC_RANGES.length),
        ease: cm(SPEC_RANGES.ease),
        flare: cm(SPEC_RANGES.flare),
        shoulderDrop: cm(SPEC_RANGES.shoulderDrop),
      })
      .strict(),
    neckline: z.enum(NECKLINES),
    sleeve: z
      .object({
        length: cm(SPEC_RANGES.sleeveLength),
        width: cm(SPEC_RANGES.sleeveWidth),
        cuff: z.enum(CUFFS),
      })
      .strict(),
    closure: z.enum(CLOSURES),
    hem: z.enum(HEMS),
    pockets: z.object({ chest: z.enum(CHEST_POCKETS), hip: z.enum(HIP_POCKETS) }).strict(),
    panels: z.object({ yoke: z.boolean(), side: z.boolean(), sleeveStripe: z.boolean(), edgeTrim: z.boolean() }).strict(),
  })
  .strict();
export type GarmentSpec = z.infer<typeof garmentSpecSchema>;

/* ------------------------------------------------------------------ */
/* Regions: the parts a generated garment has (material slots)         */
/* ------------------------------------------------------------------ */

/**
 * Region names = the generated GLB's material names, in this order, so part ids (makePartId: `p<index>-<name>`) are
 * predictable. Overrides travel between regenerated bases BY NAME (a part keeps its fabric when pockets are added).
 */
export const GARMENT_REGIONS = [
  "body",
  "yoke",
  "side-panels",
  "sleeves",
  "sleeve-stripes",
  "cuffs",
  "collar",
  "hood",
  "lapels",
  "placket",
  "pockets",
  "hem-band",
  "trim",
  "lining",
  "hardware",
] as const;
export type GarmentRegion = (typeof GARMENT_REGIONS)[number];

/** The regions a spec produces, in GARMENT_REGIONS order (the generator must emit exactly these). */
export function regionsFor(spec: GarmentSpec): GarmentRegion[] {
  const sleeves = spec.sleeve.length > 0;
  const has: Record<GarmentRegion, boolean> = {
    body: true,
    yoke: spec.panels.yoke,
    "side-panels": spec.panels.side,
    sleeves,
    "sleeve-stripes": sleeves && spec.panels.sleeveStripe,
    cuffs: sleeves && spec.sleeve.cuff !== "none",
    collar: spec.neckline === "stand" || spec.neckline === "shirt-collar",
    hood: spec.neckline === "hood",
    lapels: spec.neckline === "lapel",
    placket: spec.closure === "zip" || spec.closure === "buttons",
    pockets: spec.pockets.chest !== "none" || spec.pockets.hip !== "none",
    "hem-band": spec.hem === "rib",
    trim: spec.panels.edgeTrim,
    lining: spec.neckline === "hood" || spec.neckline === "lapel" || spec.closure !== "none",
    hardware: spec.closure === "zip" || spec.closure === "buttons",
  };
  return GARMENT_REGIONS.filter((r) => has[r]);
}

/* ------------------------------------------------------------------ */
/* Per-type rules and presets                                          */
/* ------------------------------------------------------------------ */

export interface GarmentTypeRule {
  necklines: readonly Neckline[];
  closures: readonly Closure[];
  hems: readonly Hem[];
  cuffs: readonly Cuff[];
  chestPockets: readonly ChestPocket[];
  hipPockets: readonly HipPocket[];
  panels: readonly PanelKey[];
  length: readonly [number, number];
  sleeveLength: readonly [number, number];
  /** The starting point when the designer picks the type. */
  preset: GarmentSpec;
}

const base = (type: GarmentType, s: Omit<GarmentSpec, "v" | "type">): GarmentSpec => ({ v: GARMENT_SPEC_VERSION, type, ...s });
const noPanels = { yoke: false, side: false, sleeveStripe: false, edgeTrim: false };

export const GARMENT_RULES: Record<GarmentType, GarmentTypeRule> = {
  tshirt: {
    necklines: ["crew", "v-neck"],
    closures: ["none"],
    hems: ["straight", "curved", "split"],
    cuffs: ["none", "band", "rib"],
    chestPockets: ["none", "patch"],
    hipPockets: ["none"],
    panels: ["yoke", "side", "sleeveStripe"],
    length: [42, 85],
    sleeveLength: [0, 64],
    preset: base("tshirt", {
      body: { length: 70, ease: 12, flare: 0, shoulderDrop: 2 },
      neckline: "crew",
      sleeve: { length: 22, width: 8, cuff: "none" },
      closure: "none",
      hem: "straight",
      pockets: { chest: "none", hip: "none" },
      panels: noPanels,
    }),
  },
  shirt: {
    necklines: ["shirt-collar", "stand"],
    closures: ["buttons"],
    hems: ["curved", "straight", "split"],
    cuffs: ["band", "none", "turn-up"],
    chestPockets: ["none", "patch", "welt"],
    hipPockets: ["none", "patch"],
    panels: ["yoke", "side", "sleeveStripe"],
    length: [55, 95],
    sleeveLength: [0, 66],
    preset: base("shirt", {
      body: { length: 76, ease: 14, flare: 2, shoulderDrop: 1 },
      neckline: "shirt-collar",
      sleeve: { length: 62, width: 9, cuff: "band" },
      closure: "buttons",
      hem: "curved",
      pockets: { chest: "patch", hip: "none" },
      panels: { ...noPanels, yoke: true },
    }),
  },
  hoodie: {
    necklines: ["hood", "crew"],
    closures: ["none", "zip"],
    hems: ["rib", "straight"],
    cuffs: ["rib", "none"],
    chestPockets: ["none"],
    hipPockets: ["kangaroo", "none", "welt", "patch"],
    panels: ["yoke", "side", "sleeveStripe"],
    length: [50, 85],
    sleeveLength: [0, 66],
    preset: base("hoodie", {
      body: { length: 68, ease: 20, flare: -4, shoulderDrop: 8 },
      neckline: "hood",
      sleeve: { length: 62, width: 12, cuff: "rib" },
      closure: "none",
      hem: "rib",
      pockets: { chest: "none", hip: "kangaroo" },
      panels: noPanels,
    }),
  },
  jacket: {
    necklines: ["stand", "shirt-collar", "hood", "lapel", "collarless"],
    closures: ["zip", "buttons", "none"],
    hems: ["straight", "rib", "split"],
    cuffs: ["band", "none", "rib", "turn-up"],
    chestPockets: ["none", "patch", "welt"],
    hipPockets: ["welt", "none", "patch"],
    panels: ["yoke", "side", "sleeveStripe", "edgeTrim"],
    length: [42, 90],
    sleeveLength: [0, 66],
    preset: base("jacket", {
      body: { length: 66, ease: 20, flare: 0, shoulderDrop: 6 },
      neckline: "stand",
      sleeve: { length: 62, width: 12, cuff: "band" },
      closure: "zip",
      hem: "straight",
      pockets: { chest: "none", hip: "welt" },
      panels: noPanels,
    }),
  },
  coat: {
    necklines: ["lapel", "stand", "shirt-collar", "hood", "collarless"],
    closures: ["buttons", "wrap", "zip"],
    hems: ["split", "straight"],
    cuffs: ["none", "band", "turn-up"],
    chestPockets: ["none", "welt", "patch"],
    hipPockets: ["welt", "none", "patch"],
    panels: ["yoke", "side", "sleeveStripe", "edgeTrim"],
    length: [85, 125],
    sleeveLength: [40, 68],
    preset: base("coat", {
      body: { length: 105, ease: 18, flare: 10, shoulderDrop: 2 },
      neckline: "lapel",
      sleeve: { length: 63, width: 10, cuff: "none" },
      closure: "buttons",
      hem: "split",
      pockets: { chest: "welt", hip: "welt" },
      panels: noPanels,
    }),
  },
  chapan: {
    necklines: ["collarless", "stand"],
    closures: ["wrap", "none"],
    hems: ["straight", "split"],
    cuffs: ["none", "band"],
    chestPockets: ["none"],
    hipPockets: ["none", "welt"],
    panels: ["edgeTrim", "yoke", "side", "sleeveStripe"],
    length: [90, 125],
    sleeveLength: [40, 68],
    preset: base("chapan", {
      // Fuller and longer-sleeved, as a chopon is cut (identity's heritage review); a designer can slim it down.
      body: { length: 115, ease: 30, flare: 28, shoulderDrop: 10 },
      neckline: "collarless",
      sleeve: { length: 68, width: 22, cuff: "none" },
      closure: "wrap",
      // A chopon opens at the side seams (identity, D-023 review).
      hem: "split",
      pockets: { chest: "none", hip: "none" },
      panels: { ...noPanels, edgeTrim: true },
    }),
  },
  vest: {
    necklines: ["v-neck", "crew", "stand", "collarless", "lapel"],
    closures: ["buttons", "zip", "none"],
    hems: ["straight", "split", "rib"],
    cuffs: ["none"],
    chestPockets: ["none", "welt", "patch"],
    hipPockets: ["welt", "none", "patch"],
    panels: ["yoke", "side", "edgeTrim"],
    length: [42, 80],
    sleeveLength: [0, 0],
    preset: base("vest", {
      body: { length: 62, ease: 10, flare: 0, shoulderDrop: 0 },
      neckline: "v-neck",
      sleeve: { length: 0, width: 6, cuff: "none" },
      closure: "buttons",
      hem: "straight",
      pockets: { chest: "welt", hip: "welt" },
      panels: noPanels,
    }),
  },
};

/* ------------------------------------------------------------------ */
/* Compatibility                                                       */
/* ------------------------------------------------------------------ */

export const GARMENT_ISSUES = [
  "option_not_for_type",
  "out_of_range",
  "cuff_without_sleeve",
  "stripe_without_sleeve",
  "lapel_needs_open_front",
  "kangaroo_needs_pullover",
  "wrap_neckline",
  "curved_hem_too_short",
  "turn_up_needs_long_sleeve",
] as const;
export type GarmentIssueCode = (typeof GARMENT_ISSUES)[number];
export interface GarmentIssue {
  code: GarmentIssueCode;
  /** The spec path the issue is about, e.g. "sleeve.cuff". */
  path: string;
}

/** Everything that makes a schema-valid spec unbuildable or incoherent for its type. Empty = compatible. */
export function garmentIssues(spec: GarmentSpec): GarmentIssue[] {
  const rule = GARMENT_RULES[spec.type];
  const out: GarmentIssue[] = [];
  const allowed = <T>(list: readonly T[], value: T, path: string) => {
    if (!list.includes(value)) out.push({ code: "option_not_for_type", path });
  };
  allowed(rule.necklines, spec.neckline, "neckline");
  allowed(rule.closures, spec.closure, "closure");
  allowed(rule.hems, spec.hem, "hem");
  allowed(rule.cuffs, spec.sleeve.cuff, "sleeve.cuff");
  allowed(rule.chestPockets, spec.pockets.chest, "pockets.chest");
  allowed(rule.hipPockets, spec.pockets.hip, "pockets.hip");
  for (const key of PANELS) if (spec.panels[key] && !rule.panels.includes(key)) out.push({ code: "option_not_for_type", path: `panels.${key}` });
  const within = (value: number, [min, max]: readonly [number, number], path: string) => {
    if (value < min || value > max) out.push({ code: "out_of_range", path });
  };
  within(spec.body.length, rule.length, "body.length");
  within(spec.sleeve.length, rule.sleeveLength, "sleeve.length");

  const sleeveless = spec.sleeve.length === 0;
  if (sleeveless && spec.sleeve.cuff !== "none") out.push({ code: "cuff_without_sleeve", path: "sleeve.cuff" });
  if (sleeveless && spec.panels.sleeveStripe) out.push({ code: "stripe_without_sleeve", path: "panels.sleeveStripe" });
  if (spec.neckline === "lapel" && spec.closure === "zip") out.push({ code: "lapel_needs_open_front", path: "closure" });
  if (spec.pockets.hip === "kangaroo" && spec.closure !== "none" && spec.closure !== "zip")
    out.push({ code: "kangaroo_needs_pullover", path: "pockets.hip" });
  if (spec.closure === "wrap" && (spec.neckline === "crew" || spec.neckline === "v-neck" || spec.neckline === "hood"))
    out.push({ code: "wrap_neckline", path: "neckline" });
  if (spec.hem === "curved" && spec.body.length < 55) out.push({ code: "curved_hem_too_short", path: "hem" });
  if (spec.sleeve.cuff === "turn-up" && spec.sleeve.length < 40) out.push({ code: "turn_up_needs_long_sleeve", path: "sleeve.cuff" });
  return out;
}

const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value));

/**
 * The nearest compatible spec: options the type does not offer fall back to its preset, numbers are clamped, and the
 * cross rules are resolved (sleeveless → no cuff or stripe, …). Use it when the type changes or AI proposes a spec;
 * the result always has no issues (unit-tested).
 */
export function normalizeGarmentSpec(spec: GarmentSpec): GarmentSpec {
  const rule = GARMENT_RULES[spec.type];
  const p = rule.preset;
  const pick = <T>(list: readonly T[], value: T, fallback: T) => (list.includes(value) ? value : fallback);
  const out: GarmentSpec = {
    v: GARMENT_SPEC_VERSION,
    type: spec.type,
    body: {
      length: clamp(spec.body.length, rule.length),
      ease: clamp(spec.body.ease, SPEC_RANGES.ease),
      flare: clamp(spec.body.flare, SPEC_RANGES.flare),
      shoulderDrop: clamp(spec.body.shoulderDrop, SPEC_RANGES.shoulderDrop),
    },
    neckline: pick(rule.necklines, spec.neckline, p.neckline),
    sleeve: {
      length: clamp(spec.sleeve.length, rule.sleeveLength),
      width: clamp(spec.sleeve.width, SPEC_RANGES.sleeveWidth),
      cuff: pick(rule.cuffs, spec.sleeve.cuff, p.sleeve.cuff),
    },
    closure: pick(rule.closures, spec.closure, p.closure),
    hem: pick(rule.hems, spec.hem, p.hem),
    pockets: {
      chest: pick(rule.chestPockets, spec.pockets.chest, p.pockets.chest),
      hip: pick(rule.hipPockets, spec.pockets.hip, p.pockets.hip),
    },
    panels: {
      yoke: spec.panels.yoke && rule.panels.includes("yoke"),
      side: spec.panels.side && rule.panels.includes("side"),
      sleeveStripe: spec.panels.sleeveStripe && rule.panels.includes("sleeveStripe"),
      edgeTrim: spec.panels.edgeTrim && rule.panels.includes("edgeTrim"),
    },
  };
  if (out.sleeve.length === 0) {
    out.sleeve.cuff = "none";
    out.panels.sleeveStripe = false;
  }
  if (out.sleeve.cuff === "turn-up" && out.sleeve.length < 40) out.sleeve.cuff = rule.cuffs.includes("band") ? "band" : "none";
  if (out.neckline === "lapel" && out.closure === "zip") out.closure = rule.closures.includes("buttons") ? "buttons" : "none";
  if (out.pockets.hip === "kangaroo" && out.closure !== "none" && out.closure !== "zip") out.pockets.hip = "none";
  if (out.closure === "wrap" && (out.neckline === "crew" || out.neckline === "v-neck" || out.neckline === "hood"))
    out.neckline = rule.necklines.find((n) => n === "collarless" || n === "lapel" || n === "stand") ?? p.neckline;
  if (out.hem === "curved" && out.body.length < 55) out.hem = rule.hems.includes("straight") ? "straight" : p.hem;
  return out;
}

/** The spec a designer starts from for a type. */
export const presetFor = (type: GarmentType): GarmentSpec => structuredClone(GARMENT_RULES[type].preset);
