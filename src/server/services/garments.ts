/**
 * Garments generated from a GarmentSpec ("Create a design", D-023). OWNER: atelier-platform.
 *
 * The route validates the spec against its schema; here garmentIssues refuses incoherent specs (422
 * garment_incompatible { issues }). src/garment builds the GLB deterministically (same spec → same bytes), and the
 * normal asset pipeline stores it as a project asset. Building the same spec in the same project reuses that asset
 * (same bytes → same original blob hash). Regions map to part ids by the processed manifest's part NAMES, never by
 * index. The piece and V1 then go through createDesign, so a generated garment is validated, versioned, credited and
 * authorised exactly like any other piece.
 */
import { createHash } from "node:crypto";
import { and, eq, max } from "drizzle-orm";
import type { AssetManifest } from "@/contracts/asset";
import { DESIGN_STATE_SCHEMA, type DesignState } from "@/contracts/design-state";
import { GARMENT_REGIONS, garmentIssues, regionsFor, type GarmentRegion, type GarmentSpec } from "@/contracts/garment";
import type { CreatedGarmentDesign, GarmentAssetDTO, GarmentLook } from "@/contracts/garment-api";
import { DEFAULT_PRESENTATION } from "@/lib/design-state";
import { hitRateLimit, peekRateLimit } from "../auth/rate-limit";
import { loadSubject, requireProject } from "../authz";
import type { Actor, Ctx } from "../context";
import { assets, designs, versions } from "../db/schema";
import { assetDTOs } from "../dto/versions";
import { AppError } from "../errors";
import { knownFabricIds } from "../library";
import { storeProjectAsset } from "./assets";
import { createDesign } from "./versions";

/** src/garment's buildGarmentGlb (injected, so tests and scripts can supply a double). */
export type GarmentGlbBuilder = (spec: GarmentSpec) => Uint8Array | Promise<Uint8Array>;

/**
 * New generated bases per person, shared by /garments and /garment-assets. Every new spec stores a GLB twice
 * (optimised + original, MBs), so a scripted account must not be able to fill the disk. Reusing the same spec's base
 * stores nothing and does not count. Same in-memory sliding window as the other limits (src/server/auth/rate-limit).
 */
export const GARMENT_BUILD_LIMIT = { builds: 30, windowMs: 10 * 60_000 } as const;
export const garmentBuildKey = (userId: string) => `garment-build:${userId}`;

/** The creator's V1 contribution; the route stores it in their language (messages create.creditDesign). */
export const DESIGN_BUILDER_CONTRIBUTION = "Created in the design builder";

function assertCompatible(spec: GarmentSpec): void {
  const issues = garmentIssues(spec);
  if (issues.length) throw new AppError("garment_incompatible", "these choices do not work together for this garment", { issues });
}

/** region → part id, read from the processed manifest by part NAME. It must be exactly regionsFor(spec). */
export function regionsFromManifest(manifest: AssetManifest, spec: GarmentSpec): Partial<Record<GarmentRegion, string>> {
  const expected = regionsFor(spec);
  const known = new Set<string>(GARMENT_REGIONS);
  const regions: Partial<Record<GarmentRegion, string>> = {};
  let ok = manifest.parts.length === expected.length;
  for (const part of manifest.parts) {
    const region = part.name as GarmentRegion;
    if (!known.has(region) || regions[region]) ok = false;
    else regions[region] = part.id;
  }
  if (!ok || expected.some((r) => !regions[r]))
    throw new AppError("garment_build_failed", "the generated garment does not have the parts its spec needs", {
      expected,
      parts: manifest.parts.map((p) => p.name),
    });
  return regions;
}

/** Build, or reuse when the same spec was built in this project before, the generated base. Callers authorise. */
async function garmentBase(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  spec: GarmentSpec,
  opts: { name: string; build: GarmentGlbBuilder },
): Promise<GarmentAssetDTO> {
  assertCompatible(spec);
  let bytes: Uint8Array;
  try {
    bytes = await opts.build(spec);
  } catch (err) {
    console.error("[garments] build failed", err);
    throw new AppError("garment_build_failed", "the garment could not be generated");
  }
  const originalHash = createHash("sha256").update(bytes).digest("hex");
  const existing = ctx.db
    .select()
    .from(assets)
    .where(and(eq(assets.projectId, projectId), eq(assets.kind, "garment"), eq(assets.originalBlobHash, originalHash)))
    .get();
  if (existing) return { asset: assetDTOs(ctx.db, [existing])[0], regions: regionsFromManifest(existing.manifest, spec) };
  // Only a new base counts, and it is checked before the (heavier) pipeline runs.
  const key = garmentBuildKey(actor.id);
  const now = ctx.now().getTime();
  const limit = peekRateLimit(key, GARMENT_BUILD_LIMIT.builds, GARMENT_BUILD_LIMIT.windowMs, now);
  if (!limit.ok)
    throw new AppError("rate_limited", "too many new garments in a short time", { retryAfterSeconds: limit.retryAfterSeconds });
  try {
    const { dto, manifest } = await storeProjectAsset(ctx, actor, projectId, {
      bytes,
      filename: `${spec.type}.glb`,
      kind: "garment",
      name: opts.name,
      category: spec.type,
    });
    hitRateLimit(key, GARMENT_BUILD_LIMIT.windowMs, now);
    return { asset: dto, regions: regionsFromManifest(manifest, spec) };
  } catch (err) {
    // The pipeline refusing generated output is a generator fault, not the designer's: say so in one code.
    if (err instanceof AppError && err.code.startsWith("asset_")) {
      console.error("[garments] pipeline refused a generated garment", err.code, err.details);
      throw new AppError("garment_build_failed", "the generated garment did not pass the asset pipeline", { pipelineCode: err.code });
    }
    throw err;
  }
}

/**
 * POST /api/projects/:id/garment-assets: the base for a changed spec (studio "Edit design"). design.edit.
 * With `designId`, a new base is named after the piece and the version it is built for ("Oxblood wrap coat · V3"),
 * which is what the studio shows under "3D garment"; a reused base keeps its first name.
 */
export async function buildGarmentAsset(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  spec: GarmentSpec,
  opts: { build: GarmentGlbBuilder; designId?: string },
): Promise<GarmentAssetDTO> {
  requireProject(ctx.db, loadSubject(ctx.db, actor), projectId, "design.edit");
  let name: string = spec.type;
  if (opts.designId) {
    const design = ctx.db.select({ title: designs.title, projectId: designs.projectId }).from(designs).where(eq(designs.id, opts.designId)).get();
    if (!design || design.projectId !== projectId) throw new AppError("not_found", "piece not found in this project");
    const last = ctx.db.select({ n: max(versions.number) }).from(versions).where(eq(versions.designId, opts.designId)).get()?.n ?? 0;
    name = `${design.title} · V${last + 1}`;
  }
  return garmentBase(ctx, actor, projectId, spec, { name, build: opts.build });
}

/** POST /api/projects/:id/garments: a new piece whose V1 is the generated garment with its look. design.create. */
export async function createGarmentDesign(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  input: { title: string; spec: GarmentSpec; look: GarmentLook },
  opts: { build: GarmentGlbBuilder; contribution?: string },
): Promise<CreatedGarmentDesign> {
  requireProject(ctx.db, loadSubject(ctx.db, actor), projectId, "design.create");
  assertCompatible(input.spec);
  const look = { parts: input.look.parts ?? {}, accessories: input.look.accessories ?? [], presentation: input.look.presentation };
  const present = new Set<string>(regionsFor(input.spec));
  const strays = Object.keys(look.parts).filter((region) => !present.has(region));
  if (strays.length)
    throw new AppError("invalid_input", "the look styles parts this garment does not have", { field: "look.parts", regions: strays });
  // Unknown fabrics are refused before anything is generated, so a typo never leaves an asset behind.
  const fabrics = knownFabricIds();
  if (fabrics) {
    const used = [...Object.values(look.parts), ...look.accessories.flatMap((a) => Object.values(a.parts))].map((p) => p?.material);
    const unknown = [...new Set(used.filter((m): m is string => !!m && !fabrics.has(m)))];
    if (unknown.length) throw new AppError("reference_invalid", "unknown fabrics", { field: "fabrics", materials: unknown });
  }

  const base = await garmentBase(ctx, actor, projectId, input.spec, { name: input.title.trim(), build: opts.build });
  const parts: DesignState["parts"] = {};
  for (const [region, override] of Object.entries(look.parts)) {
    const partId = base.regions[region as GarmentRegion];
    if (override && partId) parts[partId] = override;
  }
  const state: DesignState = {
    schema: DESIGN_STATE_SCHEMA,
    base: { assetId: base.asset.id, blobHash: base.asset.blobHash },
    garment: input.spec,
    parts,
    accessories: look.accessories,
    presentation: look.presentation ?? { ...DEFAULT_PRESENTATION },
  };
  const { designId, versionId } = await createDesign(
    ctx,
    actor,
    projectId,
    { title: input.title, category: input.spec.type, assetId: base.asset.id, state },
    { builderContribution: opts.contribution?.trim() || DESIGN_BUILDER_CONTRIBUTION },
  );
  return { projectId, designId, versionId, asset: base };
}
