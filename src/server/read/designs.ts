/**
 * Reads for designs, versions, notes, reviews, assets — privacy-filtered for the actor.
 * Every function returns null (or []) when the actor cannot see the resource. OWNER: atelier-platform.
 */
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { AssetKind } from "@/contracts/asset";
import type { StateChange } from "@/contracts/design-state";
import type {
  AssetDTO,
  DesignSummary,
  EvidenceDTO,
  NoteDTO,
  ReviewDTO,
  ReviewStatus,
  VersionDetail,
  VersionSummary,
} from "@/contracts/domain";
import type { Capability } from "@/contracts/roles";
import { diffStates } from "@/lib/design-state";
import { canViewProject, loadProjectFacts, loadSubject, projectCapabilities, type Subject } from "../authz";
import type { Actor, Ctx } from "../context";
import { alternatives, assets, designs, evidence, notes, reviews, versions } from "../db/schema";
import { evidenceDTOs, noteThreads, reviewDTOs } from "../dto/collab";
import { assetDTOs, designSummaries, loadAssetRows, parseState, versionDetails, versionSummaries } from "../dto/versions";
import { getDraft as draftFor, type DraftDTO } from "../services/versions";

export interface LibraryAssetDTO extends AssetDTO {
  libraryId: string;
  category: string;
  names: { en: string; uz: string; ru: string } | null;
  thumbnailUrl: string | null;
}

/** A design with everything the workspace needs to render it. */
export interface DesignDetail extends Omit<DesignSummary, "baseAsset"> {
  baseAsset: AssetDTO;
  /** Every asset referenced by any version of this design (garments + accessories), by id. */
  assets: AssetDTO[];
  viewerCapabilities: Capability[];
}

function visibleDesign(ctx: Ctx, subject: Subject | null, designId: string) {
  const design = ctx.db.select().from(designs).where(eq(designs.id, designId)).get();
  if (!design) return null;
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, design.projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  return { design, facts };
}

export function readDesign(ctx: Ctx, actor: Actor | null, designId: string): DesignDetail | null {
  const subject = loadSubject(ctx.db, actor);
  const found = visibleDesign(ctx, subject, designId);
  if (!found) return null;
  const [summary] = designSummaries(ctx.db, [found.design]);
  const assetIds = new Set<string>([found.design.baseAssetId]);
  for (const v of ctx.db.select({ state: versions.state }).from(versions).where(eq(versions.designId, designId)).all()) {
    const s = parseState(v);
    assetIds.add(s.base.assetId);
    for (const a of s.accessories) assetIds.add(a.assetId);
  }
  const rows = [...loadAssetRows(ctx.db, assetIds).values()];
  const dtos = assetDTOs(ctx.db, rows);
  const base = dtos.find((a) => a.id === found.design.baseAssetId);
  if (!base) return null;
  return { ...summary, baseAsset: base, assets: dtos, viewerCapabilities: projectCapabilities(subject, found.facts) };
}

export function readProjectDesigns(ctx: Ctx, actor: Actor | null, projectId: string): DesignSummary[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  const rows = ctx.db.select().from(designs).where(eq(designs.projectId, projectId)).orderBy(asc(designs.createdAt)).all();
  return designSummaries(ctx.db, rows);
}

/** All versions of a design across alternatives, oldest → newest. */
export function readDesignVersions(ctx: Ctx, actor: Actor | null, designId: string): VersionSummary[] | null {
  const subject = loadSubject(ctx.db, actor);
  if (!visibleDesign(ctx, subject, designId)) return null;
  const rows = ctx.db.select().from(versions).where(eq(versions.designId, designId)).orderBy(asc(versions.number)).all();
  return versionSummaries(ctx.db, rows);
}

export function readVersion(ctx: Ctx, actor: Actor | null, versionId: string): VersionDetail | null {
  const row = ctx.db.select().from(versions).where(eq(versions.id, versionId)).get();
  if (!row) return null;
  if (!visibleDesign(ctx, loadSubject(ctx.db, actor), row.designId)) return null;
  return versionDetails(ctx.db, [row])[0];
}

export function readCompare(
  ctx: Ctx,
  actor: Actor | null,
  fromId: string,
  toId: string,
): { from: VersionDetail; to: VersionDetail; changes: StateChange[] } | null {
  const rows = ctx.db.select().from(versions).where(inArray(versions.id, [fromId, toId])).all();
  const from = rows.find((r) => r.id === fromId);
  const to = rows.find((r) => r.id === toId);
  if (!from || !to || from.designId !== to.designId) return null;
  if (!visibleDesign(ctx, loadSubject(ctx.db, actor), from.designId)) return null;
  const [a, b] = versionDetails(ctx.db, [from, to]);
  return { from: a, to: b, changes: diffStates(a.state, b.state) };
}

export function readDraft(ctx: Ctx, actor: Actor | null, designId: string, alternativeId: string): DraftDTO | null {
  if (!actor) return null;
  try {
    return draftFor(ctx, actor, designId, alternativeId);
  } catch {
    return null;
  }
}

export function readDesignNotes(ctx: Ctx, actor: Actor | null, designId: string): NoteDTO[] | null {
  if (!visibleDesign(ctx, loadSubject(ctx.db, actor), designId)) return null;
  return noteThreads(ctx.db, ctx.db.select().from(notes).where(eq(notes.designId, designId)).all());
}

export function readDesignReviews(ctx: Ctx, actor: Actor | null, designId: string): ReviewDTO[] | null {
  if (!visibleDesign(ctx, loadSubject(ctx.db, actor), designId)) return null;
  return reviewDTOs(ctx.db, ctx.db.select().from(reviews).where(eq(reviews.designId, designId)).orderBy(desc(reviews.createdAt)).all());
}

export function readProjectReviews(
  ctx: Ctx,
  actor: Actor | null,
  projectId: string,
  opts: { status?: ReviewStatus[] } = {},
): ReviewDTO[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  const where = opts.status?.length
    ? and(eq(reviews.projectId, projectId), inArray(reviews.status, opts.status))
    : eq(reviews.projectId, projectId);
  return reviewDTOs(ctx.db, ctx.db.select().from(reviews).where(where).orderBy(desc(reviews.createdAt)).all());
}

/** A sign-off plus exactly which evidence its approval recorded (visible / redacted per actor). */
export function readReview(ctx: Ctx, actor: Actor | null, reviewId: string): { review: ReviewDTO; evidence: EvidenceDTO[] } | null {
  const row = ctx.db.select().from(reviews).where(eq(reviews.id, reviewId)).get();
  if (!row) return null;
  const subject = loadSubject(ctx.db, actor);
  if (!visibleDesign(ctx, subject, row.designId)) return null;
  const ev = ctx.db.select().from(evidence).where(eq(evidence.reviewId, reviewId)).all();
  return { review: reviewDTOs(ctx.db, [row])[0], evidence: evidenceDTOs(ctx.db, ev, subject, ctx.now()) };
}

/** Line heads of every piece in a project, with states (the line board, D-013). */
export function readLineHeads(ctx: Ctx, actor: Actor | null, projectId: string): VersionDetail[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  const heads = ctx.db
    .select({ head: alternatives.headVersionId })
    .from(alternatives)
    .innerJoin(designs, eq(designs.id, alternatives.designId))
    .where(and(eq(designs.projectId, projectId), eq(alternatives.kind, "main")))
    .all()
    .map((r) => r.head)
    .filter((x): x is string => !!x);
  if (!heads.length) return [];
  return versionDetails(ctx.db, ctx.db.select().from(versions).where(inArray(versions.id, heads)).all());
}

export function readLibraryAssets(ctx: Ctx, kind?: AssetKind): LibraryAssetDTO[] {
  const rows = ctx.db
    .select()
    .from(assets)
    .where(kind ? and(isNull(assets.projectId), eq(assets.kind, kind)) : isNull(assets.projectId))
    .orderBy(asc(assets.kind), asc(assets.name))
    .all();
  const dtos = assetDTOs(ctx.db, rows);
  return rows.map((r, i) => ({
    ...dtos[i],
    libraryId: r.libraryId ?? r.id,
    category: r.category,
    names: r.names ?? null,
    thumbnailUrl: r.thumbnailUrl,
  }));
}

export function readProjectAssets(ctx: Ctx, actor: Actor | null, projectId: string): AssetDTO[] | null {
  const subject = loadSubject(ctx.db, actor);
  const facts = loadProjectFacts(ctx.db, subject?.id ?? null, projectId);
  if (!facts || !canViewProject(subject, facts)) return null;
  return assetDTOs(ctx.db, ctx.db.select().from(assets).where(eq(assets.projectId, projectId)).orderBy(desc(assets.createdAt)).all());
}
