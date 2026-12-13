/**
 * Versioning workflows (architecture §3): create (optimistic concurrency + hash chain), restore, adopt,
 * alternatives, drafts. OWNER: atelier-platform.
 *
 * createVersion(ctx, actor, args) is the single path that writes `versions` — the API, the AI layer
 * (origin "ai_proposal" + aiRunId), the seed and design creation (origin "import") all go through it.
 * It publishes `version.created` after commit.
 */
import { and, eq, inArray, max, sql } from "drizzle-orm";
import { designStateSchema, type DesignState } from "@/contracts/design-state";
import type {
  AlternativeKind,
  AlternativeSummary,
  DraftDTO,
  VersionCredit,
  VersionOrigin,
  VersionSummary,
} from "@/contracts/domain";
import type { Capability, ProjectRole } from "@/contracts/roles";
import { createInitialState, diffStates } from "@/lib/design-state";
import { newId } from "@/lib/ids";
import { loadSubject, projectCapabilities, requireAnyCapability, requireProject } from "../authz";
import type { Actor, Ctx } from "../context";
import { writeTx, type Db } from "../db";
import {
  alternatives,
  assets,
  blobRefs,
  blobs,
  designDrafts,
  designs,
  projectMembers,
  versionPreviews,
  versions,
} from "../db/schema";
import { alternativeSummaries, parseState, versionSummary, type VersionRow } from "../dto/versions";
import { LIMITS } from "../env";
import { AppError } from "../errors";
import { zodIssues } from "../http";
import { knownFabricIds } from "../library";
import { canonicalStateText, computeStateHash, computeVersionHash } from "../versioning/hash";
import { recordActivity } from "./activity";

export interface PreviewRef {
  view: (typeof versionPreviews.$inferSelect)["view"];
  hash: string;
  width: number;
  height: number;
}

export interface CreateVersionArgs {
  /** Stable id (seed importer only); generated otherwise. */
  id?: string;
  designId: string;
  alternativeId: string;
  /** The version the change started from; must be the alternative's current head (else 409). */
  parentVersionId: string | null;
  state: unknown;
  note: string;
  credits?: VersionCredit[];
  previews?: PreviewRef[];
  origin: VersionOrigin;
  aiRunId?: string | null;
  restoredFromVersionId?: string | null;
  adoptedFromVersionId?: string | null;
}

interface PreparedVersion extends Omit<CreateVersionArgs, "state"> {
  state: DesignState;
  stateText: string;
}

const ORIGIN_CAPABILITY: Record<VersionOrigin, Capability> = {
  manual: "design.version",
  ai_proposal: "design.version",
  restore: "design.version",
  adopt: "alternative.adopt",
  import: "design.create",
};

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

/** Parse + canonicalise a design state; enforce the size limit. */
export function prepareState(state: unknown): { state: DesignState; stateText: string } {
  const parsed = designStateSchema.safeParse(state);
  if (!parsed.success) throw new AppError("state_invalid", "design state does not match the contract", zodIssues(parsed.error));
  const stateText = canonicalStateText(parsed.data);
  if (Buffer.byteLength(stateText, "utf8") > LIMITS.stateBytes)
    throw new AppError("state_too_large", `design state exceeds ${LIMITS.stateBytes} bytes`);
  return { state: JSON.parse(stateText) as DesignState, stateText };
}

function stateBlobHashes(state: DesignState): string[] {
  return [...new Set([state.base.blobHash, ...state.accessories.map((a) => a.blobHash)])];
}

/** Async part of validation: every referenced blob must exist in the store. */
async function assertBlobsOnDisk(ctx: Ctx, hashes: string[]): Promise<void> {
  for (const hash of hashes) {
    if (!(await ctx.blobs.has(hash))) throw new AppError("blob_missing", "a referenced file is missing", { hash });
  }
}

/**
 * Referenced assets must be library assets or assets of this project, of the right kind, and the blob hash
 * must match the asset; part ids must exist in the asset manifest; fabric ids must exist in the library.
 */
export function assertStateReferences(tx: Db, projectId: string, state: DesignState): void {
  const ids = [state.base.assetId, ...state.accessories.map((a) => a.assetId)];
  const rows = new Map(
    tx
      .select()
      .from(assets)
      .where(inArray(assets.id, [...new Set(ids)]))
      .all()
      .map((a) => [a.id, a]),
  );
  const usable = (id: string) => {
    const a = rows.get(id);
    return a && (a.projectId === null || a.projectId === projectId) ? a : undefined;
  };
  const base = usable(state.base.assetId);
  if (!base || base.kind !== "garment" || base.blobHash !== state.base.blobHash)
    throw new AppError("reference_invalid", "base garment is not an available asset", { field: "base", assetId: state.base.assetId });
  const partIds = new Set(base.manifest.parts.map((p) => p.id));
  const unknownParts = Object.keys(state.parts).filter((id) => !partIds.has(id));
  if (unknownParts.length) throw new AppError("reference_invalid", "unknown garment parts", { field: "parts", partIds: unknownParts });

  const fabrics = knownFabricIds();
  const checkFabrics = (parts: Record<string, { material?: string }>) => {
    if (!fabrics) return;
    const unknown = Object.values(parts)
      .map((p) => p.material)
      .filter((m): m is string => !!m && !fabrics.has(m));
    if (unknown.length) throw new AppError("reference_invalid", "unknown fabrics", { field: "fabrics", materials: [...new Set(unknown)] });
  };
  checkFabrics(state.parts);

  const accessoryIds = new Set<string>();
  for (const acc of state.accessories) {
    if (accessoryIds.has(acc.id))
      throw new AppError("reference_invalid", "duplicate accessory id", { field: "accessories", accessoryId: acc.id });
    accessoryIds.add(acc.id);
    const asset = usable(acc.assetId);
    if (!asset || asset.kind !== "accessory" || asset.blobHash !== acc.blobHash)
      throw new AppError("reference_invalid", "accessory is not an available asset", { field: "accessories", assetId: acc.assetId });
    const accParts = new Set(asset.manifest.parts.map((p) => p.id));
    const unknown = Object.keys(acc.parts).filter((id) => !accParts.has(id));
    if (unknown.length)
      throw new AppError("reference_invalid", "unknown accessory parts", { field: "accessories", assetId: acc.assetId, partIds: unknown });
    checkFabrics(acc.parts);
  }
}

/** What each kind of change requires (roles are meaningful: a photographer can only re-light, etc.). */
function requiredForChanges(changes: ReturnType<typeof diffStates>): { scope: string; anyOf: Capability[] }[] {
  const needs = new Map<string, Capability[]>();
  for (const c of changes) {
    if (c.scope === "base") needs.set("base", ["asset.import"]);
    else if (c.scope === "part") needs.set("part", ["design.edit"]);
    else if (c.scope === "accessory") needs.set("accessory", ["look.compose", "design.edit"]);
    else if (c.scope === "presentation") needs.set("presentation", ["scene.present", "design.edit"]);
    // A generated garment's spec (cut, neckline, sleeves, pockets…) is design work; its regenerated base still
    // counts as a base change (asset.import), so spec edits stay with designers and 3D artists (D-023).
    else if (c.scope === "garment") needs.set("garment", ["design.edit"]);
  }
  return [...needs].map(([scope, anyOf]) => ({ scope, anyOf }));
}

function assertFieldCapabilities(caps: Capability[], before: DesignState, after: DesignState): void {
  for (const need of requiredForChanges(diffStates(before, after))) {
    if (!need.anyOf.some((c) => caps.includes(c)))
      throw new AppError("capability_field", `your roles cannot change ${need.scope}`, {
        scope: need.scope,
        capability: need.anyOf[0],
      });
  }
}

function memberRoles(tx: Db, projectId: string): Map<string, ProjectRole[]> {
  return new Map(
    tx
      .select({ userId: projectMembers.userId, roles: projectMembers.roles })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId))
      .all()
      .map((m) => [m.userId, m.roles]),
  );
}

/** The role an author is credited with by default for this kind of change. */
function defaultRole(roles: ProjectRole[], origin: VersionOrigin): ProjectRole | null {
  const preference: ProjectRole[] =
    origin === "adopt"
      ? ["art_director"]
      : ["designer", "textile_specialist", "3d_artist", "stylist", "photographer", "art_director"];
  return preference.find((r) => roles.includes(r)) ?? roles[0] ?? null;
}

function normalizeCredits(
  tx: Db,
  projectId: string,
  authorId: string,
  credits: VersionCredit[],
  origin: VersionOrigin,
): VersionCredit[] {
  const roles = memberRoles(tx, projectId);
  const seen = new Set<string>();
  const out: VersionCredit[] = [];
  for (const c of credits) {
    const key = `${c.userId}:${c.role}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // Carried-over credits (adopt) were validated when first given; contributors may have left since.
    if (origin !== "adopt" && !(roles.get(c.userId) ?? []).includes(c.role))
      throw new AppError("credit_invalid", "credited people must be members holding that role", {
        userId: c.userId,
        role: c.role,
      });
    out.push({ userId: c.userId, role: c.role, contribution: (c.contribution ?? "").trim().slice(0, 280) });
  }
  if (!out.some((c) => c.userId === authorId)) {
    const role = defaultRole(roles.get(authorId) ?? [], origin);
    if (role) out.unshift({ userId: authorId, role, contribution: "" });
  }
  if (out.length > LIMITS.creditsPerVersion) throw new AppError("credit_invalid", "too many credits");
  return out;
}

function assertPreviews(tx: Db, projectId: string, previews: PreviewRef[]): void {
  if (previews.length > LIMITS.previewsPerVersion) throw new AppError("invalid_input", "too many previews");
  const views = new Set<string>();
  for (const p of previews) {
    if (views.has(p.view)) throw new AppError("invalid_input", "duplicate preview view", { view: p.view });
    views.add(p.view);
    const blob = tx.select().from(blobs).where(eq(blobs.hash, p.hash)).get();
    if (!blob || !blob.contentType.startsWith("image/"))
      throw new AppError("reference_invalid", "preview is not an uploaded image", { hash: p.hash });
    const ref = tx
      .select({ hash: blobRefs.hash })
      .from(blobRefs)
      .where(
        and(
          eq(blobRefs.hash, p.hash),
          sql`(${blobRefs.projectId} = ${projectId} OR ${blobRefs.scope} = 'public')`,
        ),
      )
      .get();
    if (!ref) throw new AppError("reference_invalid", "preview was not uploaded to this project", { hash: p.hash });
  }
}

export function addBlobRef(
  tx: Db,
  ctx: Ctx,
  ref: { hash: string; scope: "public" | "project" | "user"; projectId?: string | null; userId?: string | null; refType: string; refId: string },
): void {
  tx.insert(blobRefs)
    .values({
      hash: ref.hash,
      scope: ref.scope,
      projectId: ref.projectId ?? null,
      userId: ref.userId ?? null,
      refType: ref.refType,
      refId: ref.refId,
      createdAt: ctx.now().toISOString(),
    })
    .onConflictDoNothing()
    .run();
}

/* ------------------------------------------------------------------ */
/* Core write path                                                     */
/* ------------------------------------------------------------------ */

async function prepare(ctx: Ctx, args: CreateVersionArgs): Promise<PreparedVersion> {
  const { state, stateText } = prepareState(args.state);
  await assertBlobsOnDisk(ctx, [...stateBlobHashes(state), ...(args.previews ?? []).map((p) => p.hash)]);
  return { ...args, state, stateText };
}

/**
 * Synchronous insert inside an existing write transaction. Callers must have run prepare() first.
 * Returns the inserted row and the project id.
 */
function insertVersionTx(tx: Db, ctx: Ctx, actor: Actor, v: PreparedVersion): { row: VersionRow; projectId: string } {
  const design = tx.select().from(designs).where(eq(designs.id, v.designId)).get();
  if (!design) throw new AppError("not_found", "design not found");
  const subject = loadSubject(tx, actor);
  const facts = requireProject(tx, subject, design.projectId, "project.view");
  const caps = projectCapabilities(subject, facts);
  if (!caps.includes(ORIGIN_CAPABILITY[v.origin]))
    throw new AppError("forbidden", `missing capability ${ORIGIN_CAPABILITY[v.origin]}`, {
      capability: ORIGIN_CAPABILITY[v.origin],
    });

  const alt = tx.select().from(alternatives).where(eq(alternatives.id, v.alternativeId)).get();
  if (!alt || alt.designId !== design.id) throw new AppError("not_found", "alternative not found");
  if (alt.status !== "open") throw new AppError("alternative_closed", "this alternative is closed", { status: alt.status });

  // Optimistic concurrency: the change must start from the alternative's current head.
  const expected = alt.headVersionId ?? alt.forkedFromVersionId ?? null;
  if ((v.parentVersionId ?? null) !== expected) {
    const head = expected ? tx.select().from(versions).where(eq(versions.id, expected)).get() : undefined;
    throw new AppError("version_conflict", "the alternative moved on since you started editing", {
      headVersionId: expected,
      head: head ? versionSummary(tx, head) : null,
    });
  }
  const parent = expected ? tx.select().from(versions).where(eq(versions.id, expected)).get() : undefined;
  if (expected && (!parent || parent.designId !== design.id)) throw new AppError("conflict", "inconsistent version chain");

  assertStateReferences(tx, design.projectId, v.state);
  const before = parent ? parseState(parent) : null;
  if (before && v.origin !== "adopt") {
    assertFieldCapabilities(caps, before, v.state);
    if ((v.origin === "manual" || v.origin === "ai_proposal" || v.origin === "restore") && !diffStates(before, v.state).length)
      throw new AppError("no_changes", "nothing changed since the parent version");
  }

  const note = (v.note ?? "").trim();
  if (!note && (v.origin === "manual" || v.origin === "ai_proposal"))
    throw new AppError("note_required", "a design note (why) is required");
  if (note.length > 2000) throw new AppError("invalid_input", "note too long");

  const credits = normalizeCredits(tx, design.projectId, actor.id, v.credits ?? [], v.origin);
  const previews = v.previews ?? [];
  assertPreviews(tx, design.projectId, previews);

  const number = (tx.select({ n: max(versions.number) }).from(versions).where(eq(versions.designId, design.id)).get()?.n ?? 0) + 1;
  const createdAt = ctx.now().toISOString();
  const stateHash = computeStateHash(v.state);
  const fields = {
    stateHash,
    parentHash: parent?.hash ?? null,
    designId: design.id,
    alternativeId: alt.id,
    authorId: actor.id,
    credits,
    note,
    origin: v.origin,
    createdAt,
    aiRunId: v.aiRunId ?? null,
    restoredFromVersionId: v.restoredFromVersionId ?? null,
    adoptedFromVersionId: v.adoptedFromVersionId ?? null,
  };
  const row: VersionRow = {
    id: v.id ?? newId("ver"),
    number,
    parentId: parent?.id ?? null,
    state: v.stateText,
    hash: computeVersionHash(fields),
    isSeed: !!ctx.seed,
    ...fields,
  };
  tx.insert(versions).values(row).run();

  for (const p of previews) {
    tx.insert(versionPreviews)
      .values({ versionId: row.id, view: p.view, blobHash: p.hash, width: p.width, height: p.height, createdAt })
      .run();
    addBlobRef(tx, ctx, { hash: p.hash, scope: "project", projectId: design.projectId, refType: "preview", refId: row.id });
  }
  for (const hash of stateBlobHashes(v.state))
    addBlobRef(tx, ctx, { hash, scope: "project", projectId: design.projectId, refType: "version", refId: row.id });

  tx.update(alternatives).set({ headVersionId: row.id, updatedAt: createdAt }).where(eq(alternatives.id, alt.id)).run();
  tx.update(designs)
    .set({ updatedAt: createdAt, ...(alt.kind === "main" ? { baseAssetId: v.state.base.assetId } : {}) })
    .where(eq(designs.id, design.id))
    .run();
  // The working draft for this lane is now the saved version.
  tx.delete(designDrafts)
    .where(and(eq(designDrafts.userId, actor.id), eq(designDrafts.designId, design.id), eq(designDrafts.alternativeId, alt.id)))
    .run();
  recordActivity(tx, ctx, {
    projectId: design.projectId,
    actorId: actor.id,
    verb: v.origin === "adopt" ? "alternative.adopted" : "version.created",
    objectId: row.id,
    summary: `${design.title} · V${number}`,
    data: { designId: design.id, number, origin: v.origin, alternativeId: alt.id },
  });
  return { row, projectId: design.projectId };
}

function publishVersionCreated(ctx: Ctx, projectId: string, row: VersionRow) {
  ctx.publish({
    type: "version.created",
    projectId,
    designId: row.designId,
    versionId: row.id,
    number: row.number,
    alternativeId: row.alternativeId,
    authorId: row.authorId,
  });
  ctx.publish({ type: "design.updated", projectId, designId: row.designId });
}

/** Save a new immutable version. Throws AppError("version_conflict", details.head) when the lane moved. */
export async function createVersion(ctx: Ctx, actor: Actor, args: CreateVersionArgs): Promise<VersionSummary> {
  const prepared = await prepare(ctx, args);
  const { row, projectId } = writeTx(ctx.db, (tx) => insertVersionTx(tx, ctx, actor, prepared));
  publishVersionCreated(ctx, projectId, row);
  return versionSummary(ctx.db, row);
}

function previewsOf(db: Db, versionId: string): PreviewRef[] {
  return db
    .select()
    .from(versionPreviews)
    .where(eq(versionPreviews.versionId, versionId))
    .all()
    .map((p) => ({ view: p.view, hash: p.blobHash, width: p.width, height: p.height }));
}

/** Restore = a NEW version on `alternativeId` whose state equals an older version (history is never rewritten). */
export async function restoreVersion(
  ctx: Ctx,
  actor: Actor,
  sourceVersionId: string,
  input: { alternativeId: string; parentVersionId: string | null; note?: string },
): Promise<VersionSummary> {
  const source = ctx.db.select().from(versions).where(eq(versions.id, sourceVersionId)).get();
  if (!source) throw new AppError("not_found", "version not found");
  const design = ctx.db.select().from(designs).where(eq(designs.id, source.designId)).get();
  if (!design) throw new AppError("not_found", "version not found");
  requireProject(ctx.db, loadSubject(ctx.db, actor), design.projectId, "project.view");
  return createVersion(ctx, actor, {
    designId: source.designId,
    alternativeId: input.alternativeId,
    parentVersionId: input.parentVersionId,
    state: parseState(source),
    note: input.note ?? "",
    previews: previewsOf(ctx.db, source.id),
    origin: "restore",
    restoredFromVersionId: source.id,
  });
}

/* ------------------------------------------------------------------ */
/* Alternatives                                                        */
/* ------------------------------------------------------------------ */

function loadDesignForActor(ctx: Ctx, actor: Actor, designId: string) {
  const design = ctx.db.select().from(designs).where(eq(designs.id, designId)).get();
  if (!design) throw new AppError("not_found", "design not found");
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, design.projectId, "project.view");
  return { design, subject, facts };
}

export function createAlternative(
  ctx: Ctx,
  actor: Actor,
  designId: string,
  input: { name: string; kind: Exclude<AlternativeKind, "main">; fromVersionId: string; id?: string },
): AlternativeSummary {
  const { design, subject, facts } = loadDesignForActor(ctx, actor, designId);
  requireAnyCapability(subject, facts, ["design.alternative"]);
  const from = ctx.db.select().from(versions).where(eq(versions.id, input.fromVersionId)).get();
  if (!from || from.designId !== design.id) throw new AppError("not_found", "version not found");
  const at = ctx.now().toISOString();
  const row = {
    id: input.id ?? newId("alt"),
    designId: design.id,
    name: input.name.trim(),
    kind: input.kind,
    status: "open" as const,
    headVersionId: null,
    forkedFromVersionId: from.id,
    createdById: actor.id,
    createdAt: at,
    updatedAt: at,
  };
  writeTx(ctx.db, (tx) => {
    tx.insert(alternatives).values(row).run();
    recordActivity(tx, ctx, {
      projectId: design.projectId,
      actorId: actor.id,
      verb: "alternative.created",
      objectId: row.id,
      summary: `${design.title} · ${row.name}`,
      data: { designId: design.id, kind: row.kind, fromVersionId: from.id },
    });
    return null;
  });
  ctx.publish({ type: "design.updated", projectId: design.projectId, designId: design.id });
  return alternativeSummaries(ctx.db, [row])[0];
}

/** Adopt: the alternative's head becomes the line (a new version on main, origin "adopt"); credits carry over. */
export async function adoptAlternative(
  ctx: Ctx,
  actor: Actor,
  alternativeId: string,
  input: { expectedLineHeadId: string | null; note?: string },
): Promise<VersionSummary> {
  const alt = ctx.db.select().from(alternatives).where(eq(alternatives.id, alternativeId)).get();
  if (!alt) throw new AppError("not_found", "alternative not found");
  const { design, subject, facts } = loadDesignForActor(ctx, actor, alt.designId);
  requireAnyCapability(subject, facts, ["alternative.adopt"]);
  if (alt.kind === "main") throw new AppError("main_alternative", "the line cannot be adopted into itself");
  if (alt.status !== "open") throw new AppError("alternative_closed", "this alternative is closed", { status: alt.status });
  if (!alt.headVersionId) throw new AppError("alternative_empty", "this alternative has no versions yet");
  const main = ctx.db
    .select()
    .from(alternatives)
    .where(and(eq(alternatives.designId, design.id), eq(alternatives.kind, "main")))
    .get();
  if (!main) throw new AppError("conflict", "design has no line");
  const head = ctx.db.select().from(versions).where(eq(versions.id, alt.headVersionId)).get()!;

  // Credits of every version on the alternative lane (fork point excluded), merged per person and role.
  const lane = ctx.db.select().from(versions).where(eq(versions.alternativeId, alt.id)).all();
  const merged = new Map<string, VersionCredit>();
  for (const v of lane.sort((a, b) => a.number - b.number)) {
    for (const c of v.credits) {
      const key = `${c.userId}:${c.role}`;
      const prev = merged.get(key);
      const contribution = [prev?.contribution, c.contribution].filter(Boolean).join("; ").slice(0, 280);
      merged.set(key, { userId: c.userId, role: c.role, contribution });
    }
  }
  const prepared = await prepare(ctx, {
    designId: design.id,
    alternativeId: main.id,
    parentVersionId: input.expectedLineHeadId,
    state: parseState(head),
    note: input.note ?? "",
    credits: [...merged.values()],
    previews: previewsOf(ctx.db, head.id),
    origin: "adopt",
    adoptedFromVersionId: head.id,
  });
  const { row, projectId } = writeTx(ctx.db, (tx) => {
    const result = insertVersionTx(tx, ctx, actor, prepared);
    tx.update(alternatives)
      .set({ status: "adopted", updatedAt: result.row.createdAt })
      .where(eq(alternatives.id, alt.id))
      .run();
    return result;
  });
  publishVersionCreated(ctx, projectId, row);
  return versionSummary(ctx.db, row);
}

export function archiveAlternative(ctx: Ctx, actor: Actor, alternativeId: string): AlternativeSummary {
  const alt = ctx.db.select().from(alternatives).where(eq(alternatives.id, alternativeId)).get();
  if (!alt) throw new AppError("not_found", "alternative not found");
  const { design, subject, facts } = loadDesignForActor(ctx, actor, alt.designId);
  if (alt.kind === "main") throw new AppError("main_alternative", "the line cannot be archived");
  const caps = projectCapabilities(subject, facts);
  const allowed =
    caps.includes("alternative.adopt") ||
    caps.includes("project.manage") ||
    (alt.createdById === actor.id && caps.includes("design.alternative"));
  if (!allowed) throw new AppError("forbidden", "only the creator, an art director or a manager can archive", { capability: "alternative.adopt" });
  if (alt.status !== "open") throw new AppError("alternative_closed", "this alternative is closed", { status: alt.status });
  const at = ctx.now().toISOString();
  ctx.db.update(alternatives).set({ status: "archived", updatedAt: at }).where(eq(alternatives.id, alt.id)).run();
  ctx.publish({ type: "design.updated", projectId: design.projectId, designId: design.id });
  return alternativeSummaries(ctx.db, [{ ...alt, status: "archived", updatedAt: at }])[0];
}

/* ------------------------------------------------------------------ */
/* Designs                                                             */
/* ------------------------------------------------------------------ */

/**
 * The creator's contribution on a V1 configured in the garment builder (D-022). The API route stores it in the
 * creator's language (messages create.credit); this English text is the fallback for scripts and tests.
 */
export const BUILDER_CONTRIBUTION = "Started in the garment builder";

/**
 * Create a piece from a garment asset: the design, its line (main) and V1 (origin "import").
 * With `input.state` (the garment builder), V1 is exactly that configured state. It is validated like any version
 * (contract, size, garment parts, library fabrics, accessories, blobs), and its changes over the template default
 * need the same role capabilities as a later edit.
 */
export async function createDesign(
  ctx: Ctx,
  actor: Actor,
  projectId: string,
  input: { title: string; category: string; assetId: string; state?: unknown },
  opts: { designId?: string; mainAlternativeId?: string; versionId?: string; builderContribution?: string } = {},
): Promise<{ designId: string; versionId: string }> {
  const subject = loadSubject(ctx.db, actor);
  const facts = requireProject(ctx.db, subject, projectId, "design.create");
  const asset = ctx.db.select().from(assets).where(eq(assets.id, input.assetId)).get();
  if (!asset || (asset.projectId !== null && asset.projectId !== projectId))
    throw new AppError("reference_invalid", "asset not available in this project", { assetId: input.assetId });
  if (asset.kind !== "garment") throw new AppError("asset_kind_invalid", "a piece starts from a garment asset");
  const initial = createInitialState({ assetId: asset.id, blobHash: asset.blobHash });
  let state = initial;
  let credits: VersionCredit[] | undefined;
  if (input.state !== undefined) {
    state = prepareState(input.state).state;
    if (state.base.assetId !== asset.id)
      throw new AppError("state_invalid", "the configured garment is not the chosen garment", {
        field: "base",
        assetId: state.base.assetId,
        expected: asset.id,
      });
    if (state.base.blobHash !== asset.blobHash)
      throw new AppError("reference_invalid", "the configured garment file is not the garment's current file", {
        field: "base",
        assetId: asset.id,
      });
    assertFieldCapabilities(projectCapabilities(subject, facts), initial, state);
    const roles = memberRoles(ctx.db, projectId).get(actor.id) ?? [];
    const role = roles.includes("designer") ? "designer" : defaultRole(roles, "import");
    const contribution = opts.builderContribution?.trim() || BUILDER_CONTRIBUTION;
    if (role) credits = [{ userId: actor.id, role, contribution }];
  }
  const designId = opts.designId ?? newId("dsg");
  const mainId = opts.mainAlternativeId ?? newId("alt");
  const prepared = await prepare(ctx, {
    id: opts.versionId,
    designId,
    alternativeId: mainId,
    parentVersionId: null,
    state,
    note: "",
    origin: "import",
    credits,
  });
  const { row } = writeTx(ctx.db, (tx) => {
    const at = ctx.now().toISOString();
    tx.insert(designs)
      .values({
        id: designId,
        projectId,
        title: input.title.trim(),
        category: input.category.trim(),
        baseAssetId: asset.id,
        createdById: actor.id,
        createdAt: at,
        updatedAt: at,
      })
      .run();
    tx.insert(alternatives)
      .values({
        id: mainId,
        designId,
        name: "main",
        kind: "main",
        status: "open",
        headVersionId: null,
        forkedFromVersionId: null,
        createdById: actor.id,
        createdAt: at,
        updatedAt: at,
      })
      .run();
    recordActivity(tx, ctx, {
      projectId,
      actorId: actor.id,
      verb: "design.created",
      objectId: designId,
      summary: input.title.trim(),
      data: { assetId: asset.id },
    });
    return insertVersionTx(tx, ctx, actor, prepared);
  });
  publishVersionCreated(ctx, projectId, row);
  return { designId, versionId: row.id };
}

/* ------------------------------------------------------------------ */
/* Drafts (private autosave)                                           */
/* ------------------------------------------------------------------ */

export type { DraftDTO } from "@/contracts/domain";

function draftTarget(ctx: Ctx, actor: Actor, designId: string, alternativeId: string) {
  const { design, subject, facts } = loadDesignForActor(ctx, actor, designId);
  const alt = ctx.db.select().from(alternatives).where(eq(alternatives.id, alternativeId)).get();
  if (!alt || alt.designId !== design.id) throw new AppError("not_found", "alternative not found");
  return { design, alt, subject, facts };
}

export function saveDraft(
  ctx: Ctx,
  actor: Actor,
  designId: string,
  alternativeId: string,
  input: { state: unknown; baseVersionId: string | null },
): { updatedAt: string } {
  const { design, alt, subject, facts } = draftTarget(ctx, actor, designId, alternativeId);
  requireAnyCapability(subject, facts, ["design.edit", "look.compose", "scene.present"]);
  if (alt.status !== "open") throw new AppError("alternative_closed", "this alternative is closed", { status: alt.status });
  const { stateText } = prepareState(input.state);
  if (input.baseVersionId) {
    const base = ctx.db.select({ designId: versions.designId }).from(versions).where(eq(versions.id, input.baseVersionId)).get();
    if (!base || base.designId !== design.id) throw new AppError("not_found", "base version not found");
  }
  const at = ctx.now().toISOString();
  ctx.db
    .insert(designDrafts)
    .values({
      id: newId("drf"),
      userId: actor.id,
      designId: design.id,
      alternativeId: alt.id,
      state: stateText,
      baseVersionId: input.baseVersionId,
      createdAt: at,
      updatedAt: at,
    })
    .onConflictDoUpdate({
      target: [designDrafts.userId, designDrafts.designId, designDrafts.alternativeId],
      set: { state: stateText, baseVersionId: input.baseVersionId, updatedAt: at },
    })
    .run();
  return { updatedAt: at };
}

export function getDraft(ctx: Ctx, actor: Actor, designId: string, alternativeId: string): DraftDTO | null {
  draftTarget(ctx, actor, designId, alternativeId);
  const row = ctx.db
    .select()
    .from(designDrafts)
    .where(
      and(eq(designDrafts.userId, actor.id), eq(designDrafts.designId, designId), eq(designDrafts.alternativeId, alternativeId)),
    )
    .get();
  if (!row) return null;
  return {
    designId: row.designId,
    alternativeId: row.alternativeId,
    state: JSON.parse(row.state) as DesignState,
    baseVersionId: row.baseVersionId,
    updatedAt: row.updatedAt,
  };
}

export function discardDraft(ctx: Ctx, actor: Actor, designId: string, alternativeId: string): void {
  draftTarget(ctx, actor, designId, alternativeId);
  ctx.db
    .delete(designDrafts)
    .where(
      and(eq(designDrafts.userId, actor.id), eq(designDrafts.designId, designId), eq(designDrafts.alternativeId, alternativeId)),
    )
    .run();
}

/* ------------------------------------------------------------------ */
/* Previews attached after the fact (render script / late capture)     */
/* ------------------------------------------------------------------ */

export function attachPreviews(ctx: Ctx, actor: Actor | null, versionId: string, previews: PreviewRef[]): VersionSummary {
  const row = ctx.db.select().from(versions).where(eq(versions.id, versionId)).get();
  if (!row) throw new AppError("not_found", "version not found");
  const design = ctx.db.select().from(designs).where(eq(designs.id, row.designId)).get()!;
  if (actor) {
    const subject = loadSubject(ctx.db, actor);
    const facts = requireProject(ctx.db, subject, design.projectId, "project.view");
    requireAnyCapability(subject, facts, ["design.version", "scene.present"]);
  }
  writeTx(ctx.db, (tx) => {
    assertPreviews(tx, design.projectId, previews);
    const at = ctx.now().toISOString();
    // Insert-only (security review F4): a view that exists can never be swapped after people reviewed it.
    const existing = new Set(
      tx
        .select({ view: versionPreviews.view })
        .from(versionPreviews)
        .where(eq(versionPreviews.versionId, versionId))
        .all()
        .map((r) => r.view),
    );
    const taken = previews.filter((p) => existing.has(p.view)).map((p) => p.view);
    if (taken.length) throw new AppError("preview_exists", "these views already have previews", { views: taken });
    for (const p of previews) {
      tx.insert(versionPreviews)
        .values({ versionId, view: p.view, blobHash: p.hash, width: p.width, height: p.height, createdAt: at })
        .run();
      addBlobRef(tx, ctx, { hash: p.hash, scope: "project", projectId: design.projectId, refType: "preview", refId: versionId });
    }
    return null;
  });
  ctx.publish({ type: "design.updated", projectId: design.projectId, designId: design.id });
  return versionSummary(ctx.db, row);
}

/* ------------------------------------------------------------------ */
/* Lineage helpers used by reviews / evidence / portfolio              */
/* ------------------------------------------------------------------ */

/** Ancestors of a version (inclusive), newest first. */
export function lineage(db: Db, versionId: string): VersionRow[] {
  const first = db.select().from(versions).where(eq(versions.id, versionId)).get();
  if (!first) return [];
  const all = new Map(
    db
      .select()
      .from(versions)
      .where(eq(versions.designId, first.designId))
      .all()
      .map((v) => [v.id, v]),
  );
  const out: VersionRow[] = [];
  const seen = new Set<string>();
  let cursor: VersionRow | undefined = first;
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id);
    out.push(cursor);
    cursor = cursor.parentId ? all.get(cursor.parentId) : undefined;
  }
  return out;
}

export const _internal = { requiredForChanges, normalizeCredits, insertVersionTx, prepare };
