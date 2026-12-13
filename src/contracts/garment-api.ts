/**
 * HTTP inputs/outputs for garments created from a GarmentSpec ("Create a design").
 *
 * POST /api/projects/:projectId/garments          createGarmentDesignInput → CreatedGarmentDesign   (design.create)
 *   The server validates the spec (schema + garmentIssues), builds the GLB with src/garment (the same deterministic
 *   code the builder previews with), stores it through the normal asset pipeline (uploadAsset, kind "garment",
 *   category = spec.type), creates the piece and its V1 = { base: that asset, garment: spec, parts: the look mapped
 *   from region names to the generated part ids, accessories, presentation }. Credit: create.creditDesign.
 *
 * POST /api/projects/:projectId/garment-assets    buildGarmentAssetInput → GarmentAssetDTO          (design.edit)
 *   For "Edit design" in the studio: builds (or reuses, same spec in the same project) the base for a changed spec.
 *   The client then sets state.base + state.garment, carries part overrides over BY REGION NAME, and saves a version.
 *
 * Errors: 422 garment_incompatible { issues: GarmentIssue[] } · 400 invalid_input (as every endpoint) · 422 reference_invalid
 * (unknown fabric) · 403 forbidden · 404 not_found · 500 garment_build_failed.
 *
 * OWNER: lead. Other sessions import; request changes from the lead.
 */
import { z } from "zod";
import { accessoryPlacementSchema, partOverrideSchema, presentationSchema } from "./design-state";
import type { AssetDTO } from "./domain";
import { GARMENT_REGIONS, garmentSpecSchema, type GarmentIssue } from "./garment";

/** Materials and colours per region (by name, not part id: ids are assigned when the base is generated). */
export const garmentLookSchema = z
  .object({
    parts: z.partialRecord(z.enum(GARMENT_REGIONS), partOverrideSchema),
    accessories: z.array(accessoryPlacementSchema).max(24).default([]),
    presentation: presentationSchema.optional(),
  })
  .strict();
export type GarmentLook = z.input<typeof garmentLookSchema>;

export const createGarmentDesignInput = z
  .object({
    title: z.string().trim().min(1).max(120),
    spec: garmentSpecSchema,
    look: garmentLookSchema,
  })
  .strict();
export type CreateGarmentDesignInput = z.input<typeof createGarmentDesignInput>;

export interface CreatedGarmentDesign {
  projectId: string;
  designId: string;
  versionId: string;
  asset: GarmentAssetDTO;
}

export const buildGarmentAssetInput = z
  .object({
    spec: garmentSpecSchema,
    /** The piece being edited (optional): the new base is named "<piece title> · V<next>" instead of the type. */
    designId: z.string().min(1).max(64).optional(),
  })
  .strict();
export type BuildGarmentAssetInput = z.input<typeof buildGarmentAssetInput>;

export interface GarmentAssetDTO {
  /** The generated base as a normal asset (id, blobHash, manifest with part ids/names/bounds). */
  asset: AssetDTO;
  /** Part id per region present in this base, read from the processed manifest BY PART NAME (never by index). */
  regions: Partial<Record<(typeof GARMENT_REGIONS)[number], string>>;
}

export interface GarmentIncompatibleError {
  code: "garment_incompatible";
  issues: GarmentIssue[];
}
