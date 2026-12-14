/**
 * DesignState — the versioned description of one piece (garment design).
 *
 * Binary assets are referenced by content hash; everything a collaborator changes
 * (fabric, colour, finish, pattern scale, accessories, presentation) lives here.
 * Versions store this document (canonicalised) and hash it. See docs/architecture.md §3.
 *
 * OWNER: lead. Other sessions import; request changes from the lead.
 */
import { z } from "zod";
import { garmentSpecSchema } from "./garment";

export const DESIGN_STATE_SCHEMA = "atelier/design-state@1" as const;

export const sha256Hex = z.string().regex(/^[a-f0-9]{64}$/, "expected sha256 hex");
/** sRGB hex colour. Canonical form is lowercase `#rrggbb` (see canonicalizeState). */
export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "expected #rrggbb");
export const unit = z.number().min(0).max(1);
export const vec3 = z.tuple([z.number(), z.number(), z.number()]);
export type Vec3 = z.infer<typeof vec3>;

export const ENVIRONMENT_PRESETS = ["atelier", "studio", "daylight", "evening"] as const;
export type EnvironmentPreset = (typeof ENVIRONMENT_PRESETS)[number];

export const STANDARD_VIEWS = ["front", "back", "left", "right", "three_quarter", "detail"] as const;
export type StandardView = (typeof STANDARD_VIEWS)[number];

export const cameraPoseSchema = z
  .object({
    position: vec3,
    target: vec3,
    fov: z.number().min(10).max(90),
  })
  .strict();
export type CameraPose = z.infer<typeof cameraPoseSchema>;

/** Texture placement on a part, in pattern (UV) space. */
export const patternTransformSchema = z
  .object({
    scale: z.number().min(0.05).max(20),
    rotation: z.number().min(-180).max(180), // degrees
    offset: z.tuple([z.number().min(-1).max(1), z.number().min(-1).max(1)]),
  })
  .strict();
export type PatternTransform = z.infer<typeof patternTransformSchema>;

/**
 * Overrides for one part. A part = one glTF material slot of the base asset
 * (id from `makePartId(materialIndex, materialName)` in src/lib/design-state.ts).
 * Unset fields mean "as authored in the asset".
 *
 * `material` is a fabric id from the library catalog (public/library/catalog.json).
 * Library fabric ids are immutable: a changed fabric gets a new id, so old versions re-render identically.
 */
export const partOverrideSchema = z
  .object({
    material: z.string().min(1).max(64).optional(),
    color: hexColor.optional(),
    roughness: unit.optional(),
    metalness: unit.optional(),
    sheen: unit.optional(),
    sheenColor: hexColor.optional(),
    sheenRoughness: unit.optional(),
    pattern: patternTransformSchema.optional(),
    visible: z.boolean().optional(),
  })
  .strict();
export type PartOverride = z.infer<typeof partOverrideSchema>;
export const PART_OVERRIDE_FIELDS = [
  "material",
  "color",
  "roughness",
  "metalness",
  "sheen",
  "sheenColor",
  "sheenRoughness",
  "pattern",
  "visible",
] as const satisfies ReadonlyArray<keyof PartOverride>;
export type PartOverrideField = (typeof PART_OVERRIDE_FIELDS)[number];

export const transformSchema = z
  .object({
    position: vec3, // metres, garment space
    rotation: vec3, // euler XYZ, degrees
    scale: z.number().positive().max(10),
  })
  .strict();

/** An accessory (bag, shoe, eyewear, jewellery…) placed with the garment to form a look. */
export const accessoryPlacementSchema = z
  .object({
    id: z.string().min(1).max(64), // stable id within this design state
    assetId: z.string().min(1),
    blobHash: sha256Hex,
    transform: transformSchema,
    parts: z.record(z.string(), partOverrideSchema),
    visible: z.boolean(),
  })
  .strict();
export type AccessoryPlacement = z.infer<typeof accessoryPlacementSchema>;

export const presentationSchema = z
  .object({
    environment: z.enum(ENVIRONMENT_PRESETS),
    exposure: z.number().min(0.1).max(4),
    background: hexColor,
    /** Show the library dress form under the garment. */
    mannequin: z.boolean(),
    camera: cameraPoseSchema.optional(),
  })
  .strict();
export type Presentation = z.infer<typeof presentationSchema>;

export const designStateSchema = z
  .object({
    schema: z.literal(DESIGN_STATE_SCHEMA),
    base: z.object({ assetId: z.string().min(1), blobHash: sha256Hex }).strict(),
    parts: z.record(z.string(), partOverrideSchema),
    accessories: z.array(accessoryPlacementSchema).max(24),
    presentation: presentationSchema,
    /**
     * Present on garments created in the design builder: the spec the base was generated from (src/garment). The
     * base asset is always the GLB built from exactly this spec; changing the spec means generating a new base.
     */
    garment: garmentSpecSchema.optional(),
  })
  .strict();
export type DesignState = z.infer<typeof designStateSchema>;

/* ------------------------------------------------------------------ */
/* Patches: how AI proposals and UI edits express a change            */
/* ------------------------------------------------------------------ */

export const designStatePatchOpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_part"), partId: z.string().min(1), set: partOverrideSchema }).strict(),
  z
    .object({
      op: z.literal("clear_part"),
      partId: z.string().min(1),
      fields: z.array(z.enum(PART_OVERRIDE_FIELDS)).min(1),
    })
    .strict(),
  z.object({ op: z.literal("set_presentation"), set: presentationSchema.partial() }).strict(),
  z
    .object({ op: z.literal("set_accessory_visible"), accessoryId: z.string().min(1), visible: z.boolean() })
    .strict(),
]);
export type DesignStatePatchOp = z.infer<typeof designStatePatchOpSchema>;
export const designStatePatchSchema = z.array(designStatePatchOpSchema).min(1).max(32);
export type DesignStatePatch = z.infer<typeof designStatePatchSchema>;

/* ------------------------------------------------------------------ */
/* Deterministic diff result (computed by diffStates)                 */
/* ------------------------------------------------------------------ */

export type StateChange =
  | { scope: "base"; field: "asset"; from: string; to: string }
  | { scope: "part"; partId: string; field: PartOverrideField; from: unknown; to: unknown }
  | {
      scope: "accessory";
      accessoryId: string;
      field: "added" | "removed" | "visible" | "transform" | "parts";
      from: unknown;
      to: unknown;
    }
  | { scope: "presentation"; field: keyof Presentation; from: unknown; to: unknown }
  /**
   * A garment spec change (created garments), one per leaf: "type", "body.length", "neckline", "sleeve.cuff",
   * "pockets.hip", "panels.yoke"… path "" when a state gains or loses its spec as a whole.
   */
  | { scope: "garment"; path: string; from: unknown; to: unknown };
