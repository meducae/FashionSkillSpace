/** Mappers for assets, designs, alternatives and versions (batch-loaded; no N+1). OWNER: atelier-platform. */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { DesignState } from "@/contracts/design-state";
import type {
  AlternativeSummary,
  AssetDTO,
  DesignSummary,
  VersionDetail,
  VersionPreview,
  VersionSummary,
} from "@/contracts/domain";
import { diffStates } from "@/lib/design-state";
import type { Db } from "../db";
import { alternatives, assets, designs, notes, reviews, versionPreviews, versions } from "../db/schema";
import { createChainVerifier, type ChainRow } from "../versioning/hash";
import { loadUserSummaries, mustUser } from "./people";

export type VersionRow = typeof versions.$inferSelect;
export type AlternativeRow = typeof alternatives.$inferSelect;
export type DesignRow = typeof designs.$inferSelect;
export type AssetRow = typeof assets.$inferSelect;

export const blobUrl = (hash: string) => `/api/blobs/${hash}`;

/* ------------------------------------------------------------------ */
/* Assets                                                              */
/* ------------------------------------------------------------------ */

export function assetDTOs(db: Db, rows: AssetRow[]): AssetDTO[] {
  const people = loadUserSummaries(
    db,
    rows.map((r) => r.uploadedById),
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    name: r.name,
    blobHash: r.blobHash,
    originalBlobHash: r.originalBlobHash,
    manifest: r.manifest,
    license: r.license,
    uploadedBy: r.uploadedById ? (people.get(r.uploadedById) ?? null) : null,
    createdAt: r.createdAt,
  }));
}

export function loadAssetRows(db: Db, ids: Iterable<string>): Map<string, AssetRow> {
  const list = [...new Set(ids)];
  if (!list.length) return new Map();
  return new Map(
    db
      .select()
      .from(assets)
      .where(inArray(assets.id, list))
      .all()
      .map((a) => [a.id, a]),
  );
}

/* ------------------------------------------------------------------ */
/* Versions                                                            */
/* ------------------------------------------------------------------ */

export function parseState(row: Pick<VersionRow, "state">): DesignState {
  return JSON.parse(row.state) as DesignState;
}

function previewsFor(db: Db, versionIds: string[]): Map<string, VersionPreview[]> {
  const out = new Map<string, VersionPreview[]>();
  if (!versionIds.length) return out;
  const order = ["front", "three_quarter", "back", "left", "right", "detail"];
  for (const p of db.select().from(versionPreviews).where(inArray(versionPreviews.versionId, versionIds)).all()) {
    const list = out.get(p.versionId) ?? [];
    list.push({ view: p.view, url: blobUrl(p.blobHash), width: p.width, height: p.height });
    out.set(p.versionId, list);
  }
  for (const list of out.values()) list.sort((a, b) => order.indexOf(a.view) - order.indexOf(b.view));
  return out;
}

export function approvedVersionIds(db: Db, versionIds: string[]): Set<string> {
  if (!versionIds.length) return new Set();
  return new Set(
    db
      .selectDistinct({ id: reviews.versionId })
      .from(reviews)
      .where(and(inArray(reviews.versionId, versionIds), eq(reviews.status, "approved")))
      .all()
      .map((r) => r.id),
  );
}

export function versionSummaries(db: Db, rows: VersionRow[]): VersionSummary[] {
  const ids = rows.map((r) => r.id);
  const people = loadUserSummaries(
    db,
    rows.map((r) => r.authorId),
  );
  const previews = previewsFor(db, ids);
  const approved = approvedVersionIds(db, ids);
  return rows.map((r) => ({
    id: r.id,
    designId: r.designId,
    alternativeId: r.alternativeId,
    number: r.number,
    hash: r.hash,
    stateHash: r.stateHash,
    note: r.note,
    author: mustUser(people, r.authorId),
    credits: r.credits,
    origin: r.origin,
    aiRunId: r.aiRunId,
    restoredFromVersionId: r.restoredFromVersionId,
    adoptedFromVersionId: r.adoptedFromVersionId,
    parentId: r.parentId,
    previews: previews.get(r.id) ?? [],
    approved: approved.has(r.id),
    createdAt: r.createdAt,
  }));
}

export function versionSummary(db: Db, row: VersionRow): VersionSummary {
  return versionSummaries(db, [row])[0];
}

const toChainRow = (r: VersionRow): ChainRow => ({
  id: r.id,
  parentId: r.parentId,
  parentHash: r.parentHash,
  state: r.state,
  stateHash: r.stateHash,
  hash: r.hash,
  designId: r.designId,
  alternativeId: r.alternativeId,
  authorId: r.authorId,
  credits: r.credits,
  note: r.note,
  origin: r.origin,
  createdAt: r.createdAt,
  aiRunId: r.aiRunId,
  restoredFromVersionId: r.restoredFromVersionId,
  adoptedFromVersionId: r.adoptedFromVersionId,
});

/** A verifier preloaded with every version of the given designs (chains stay within a design). */
export function chainVerifierFor(db: Db, designIds: string[]) {
  const rows = designIds.length
    ? db.select().from(versions).where(inArray(versions.designId, [...new Set(designIds)])).all()
    : [];
  const byId = new Map(rows.map((r) => [r.id, toChainRow(r)]));
  return createChainVerifier(byId, (id) => {
    const row = db.select().from(versions).where(eq(versions.id, id)).get();
    return row ? toChainRow(row) : undefined;
  });
}

export function versionDetails(db: Db, rows: VersionRow[]): VersionDetail[] {
  if (!rows.length) return [];
  const summaries = versionSummaries(db, rows);
  const verifier = chainVerifierFor(
    db,
    rows.map((r) => r.designId),
  );
  const parentIds = rows.map((r) => r.parentId).filter((x): x is string => !!x);
  const parents = new Map(
    parentIds.length
      ? db
          .select({ id: versions.id, state: versions.state })
          .from(versions)
          .where(inArray(versions.id, parentIds))
          .all()
          .map((p) => [p.id, p])
      : [],
  );
  return rows.map((row, i) => {
    let state: DesignState;
    try {
      state = parseState(row);
    } catch {
      // Unparseable stored state can only mean tampering; surface it as broken integrity.
      return { ...summaries[i], state: null as unknown as DesignState, changes: [], integrity: "broken" as const };
    }
    const parent = row.parentId ? parents.get(row.parentId) : undefined;
    let changes: VersionDetail["changes"] = [];
    if (parent) {
      try {
        changes = diffStates(parseState(parent), state);
      } catch {
        changes = [];
      }
    }
    return { ...summaries[i], state, changes, integrity: verifier.verify(row.id) ? "verified" : "broken" };
  });
}

export function versionDetail(db: Db, row: VersionRow): VersionDetail {
  return versionDetails(db, [row])[0];
}

/* ------------------------------------------------------------------ */
/* Alternatives and designs                                            */
/* ------------------------------------------------------------------ */

export function alternativeSummaries(db: Db, rows: AlternativeRow[]): AlternativeSummary[] {
  const people = loadUserSummaries(
    db,
    rows.map((r) => r.createdById),
  );
  const kindOrder = (k: AlternativeRow["kind"]) => (k === "main" ? 0 : 1);
  return [...rows]
    .sort((a, b) => kindOrder(a.kind) - kindOrder(b.kind) || (a.createdAt < b.createdAt ? -1 : 1))
    .map((r) => ({
      id: r.id,
      name: r.name,
      kind: r.kind,
      status: r.status,
      headVersionId: r.headVersionId,
      forkedFromVersionId: r.forkedFromVersionId,
      createdBy: mustUser(people, r.createdById),
      createdAt: r.createdAt,
    }));
}

export function designSummaries(db: Db, rows: DesignRow[]): DesignSummary[] {
  if (!rows.length) return [];
  const designIds = rows.map((d) => d.id);
  const alts = db.select().from(alternatives).where(inArray(alternatives.designId, designIds)).all();
  const altsByDesign = new Map<string, AlternativeRow[]>();
  for (const a of alts) altsByDesign.set(a.designId, [...(altsByDesign.get(a.designId) ?? []), a]);
  const altSummaries = new Map(alternativeSummaries(db, alts).map((a) => [a.id, a]));

  const lineHeadIds = alts.filter((a) => a.kind === "main" && a.headVersionId).map((a) => a.headVersionId!);
  const heads = lineHeadIds.length
    ? new Map(
        versionSummaries(db, db.select().from(versions).where(inArray(versions.id, lineHeadIds)).all()).map((v) => [
          v.id,
          v,
        ]),
      )
    : new Map<string, VersionSummary>();

  const counts = new Map(
    db
      .select({ designId: versions.designId, n: sql<number>`count(*)` })
      .from(versions)
      .where(inArray(versions.designId, designIds))
      .groupBy(versions.designId)
      .all()
      .map((r) => [r.designId, Number(r.n)]),
  );
  const openNotes = new Map(
    db
      .select({ designId: notes.designId, n: sql<number>`count(*)` })
      .from(notes)
      .where(and(inArray(notes.designId, designIds), isNull(notes.parentId), isNull(notes.resolvedAt)))
      .groupBy(notes.designId)
      .all()
      .map((r) => [r.designId, Number(r.n)]),
  );
  const assetRows = loadAssetRows(
    db,
    rows.map((d) => d.baseAssetId),
  );

  return rows.map((d) => {
    const designAlts = altsByDesign.get(d.id) ?? [];
    const main = designAlts.find((a) => a.kind === "main");
    const asset = assetRows.get(d.baseAssetId);
    return {
      id: d.id,
      projectId: d.projectId,
      title: d.title,
      category: d.category,
      baseAsset: { id: d.baseAssetId, name: asset?.name ?? d.baseAssetId, kind: asset?.kind ?? "garment" },
      line: main?.headVersionId ? (heads.get(main.headVersionId) ?? null) : null,
      alternatives: designAlts.map((a) => altSummaries.get(a.id)!).filter(Boolean),
      versionsCount: counts.get(d.id) ?? 0,
      openNotesCount: openNotes.get(d.id) ?? 0,
      updatedAt: d.updatedAt,
    };
  });
}
