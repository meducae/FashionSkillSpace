/**
 * "Update garment file" (D-020): a new GLB for an EXISTING piece becomes a new version on the current lane.
 * OWNER: atelier-platform.
 *
 * - The file goes through the asset pipeline (processAsset) → a new project garment asset.
 * - state.base = the new asset; part overrides carry over for part ids present in the new manifest
 *   (makePartId = material index + name, so the same id means the same material slot); others are dropped.
 * - Accessories and presentation are unchanged. origin "import", the uploader credited as 3d_artist (else designer).
 * - Notes on this lane whose anchor.partId no longer exists get `needsRepin` (anchors are not moved).
 * - Same optimistic concurrency as any save: the parent must be the lane head (409 version_conflict).
 */
import { and, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import type { DesignState } from "@/contracts/design-state";
import type { GarmentUpdateDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { loadSubject, requireAnyCapability, requireProject } from "../authz";
import type { Actor, Ctx } from "../context";
import { alternatives, assets, designs, notes, projectMembers, versions } from "../db/schema";
import { parseState, versionDetail, versionSummary } from "../dto/versions";
import { AppError } from "../errors";
import { uploadAsset } from "./assets";
import { createVersion } from "./versions";

export interface UpdateGarmentArgs {
  designId: string;
  alternativeId: string;
  parentVersionId: string | null;
  bytes: Uint8Array;
  filename: string;
  note?: string;
}

export async function updateGarment(
  ctx: Ctx,
  actor: Actor,
  args: UpdateGarmentArgs,
): Promise<GarmentUpdateDTO> {
  const design = ctx.db.select().from(designs).where(eq(designs.id, args.designId)).get();
  if (!design) throw new AppError("not_found", "design not found");
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, design.projectId, "design.version");
  requireAnyCapability(subject, facts, ["asset.import"]);

  const alt = ctx.db.select().from(alternatives).where(eq(alternatives.id, args.alternativeId)).get();
  if (!alt || alt.designId !== design.id) throw new AppError("not_found", "alternative not found");
  if (alt.status !== "open") throw new AppError("alternative_closed", "this alternative is closed", { status: alt.status });
  // Check the lane before processing the file (createVersion re-checks inside its transaction).
  const expected = alt.headVersionId ?? alt.forkedFromVersionId ?? null;
  if ((args.parentVersionId ?? null) !== expected) {
    const head = expected ? ctx.db.select().from(versions).where(eq(versions.id, expected)).get() : undefined;
    throw new AppError("version_conflict", "the alternative moved on since you started editing", {
      headVersionId: expected,
      head: head ? versionSummary(ctx.db, head) : null,
    });
  }
  const parent = expected ? ctx.db.select().from(versions).where(eq(versions.id, expected)).get() : undefined;
  if (!parent) throw new AppError("conflict", "this lane has no version to update");
  const before = parseState(parent);
  const oldAsset = ctx.db.select().from(assets).where(eq(assets.id, before.base.assetId)).get();
  const oldParts = new Set(oldAsset?.manifest.parts.map((p) => p.id) ?? []);

  const asset = await uploadAsset(ctx, actor, design.projectId, {
    bytes: args.bytes,
    filename: args.filename,
    kind: "garment",
    name: args.filename.replace(/\.(glb|gltf)$/i, ""),
    category: design.category,
  });
  const newParts = new Set(asset.manifest.parts.map((p) => p.id));
  const overridden = Object.keys(before.parts);
  const carried = overridden.filter((id) => newParts.has(id)).sort();
  const dropped = overridden.filter((id) => !newParts.has(id)).sort();
  const added = [...newParts].filter((id) => !oldParts.has(id)).sort();
  const removed = [...oldParts].filter((id) => !newParts.has(id)).sort();

  const state: DesignState = {
    ...before,
    base: { assetId: asset.id, blobHash: asset.blobHash },
    parts: Object.fromEntries(carried.map((id) => [id, before.parts[id]])),
  };
  const roles =
    ctx.db
      .select({ roles: projectMembers.roles })
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, design.projectId), eq(projectMembers.userId, actor.id)))
      .get()?.roles ?? [];
  const role: ProjectRole | undefined = (["3d_artist", "designer"] as const).find((r) => roles.includes(r));
  const summary = await createVersion(ctx, actor, {
    designId: design.id,
    alternativeId: alt.id,
    parentVersionId: parent.id,
    state,
    note: args.note ?? "",
    credits: role ? [{ userId: actor.id, role, contribution: "" }] : [],
    origin: "import",
  });

  // Notes on this lane (or not tied to a version) pinned to a part the new garment no longer has.
  const laneVersionIds = ctx.db
    .select({ id: versions.id })
    .from(versions)
    .where(eq(versions.alternativeId, alt.id))
    .all()
    .map((v) => v.id);
  const pinned = ctx.db
    .select({ id: notes.id, anchor: notes.anchor })
    .from(notes)
    .where(
      and(
        eq(notes.designId, design.id),
        isNull(notes.parentId),
        isNotNull(notes.anchor),
        laneVersionIds.length ? or(isNull(notes.versionId), inArray(notes.versionId, laneVersionIds)) : isNull(notes.versionId),
      ),
    )
    .all();
  const stale = pinned.filter((n) => n.anchor?.partId && !newParts.has(n.anchor.partId)).map((n) => n.id);
  if (stale.length) {
    ctx.db
      .update(notes)
      .set({ needsRepin: true, updatedAt: ctx.now().toISOString() })
      .where(inArray(notes.id, stale))
      .run();
    for (const noteId of stale) ctx.publish({ type: "note.updated", projectId: design.projectId, designId: design.id, noteId });
  }

  const row = ctx.db.select().from(versions).where(eq(versions.id, summary.id)).get()!;
  return { version: versionDetail(ctx.db, row), asset, parts: { carried, dropped, added, removed }, notesNeedingRepin: stale };
}
