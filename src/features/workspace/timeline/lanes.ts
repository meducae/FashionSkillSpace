/**
 * Version timeline layout: one lane per alternative (the Line first), versions placed in a shared column grid
 * ordered by version number, so forks and adoptions line up in time ("how the garment evolved").
 * Pure; the filmstrip component only renders this.
 */
import type { AlternativeSummary, VersionSummary } from "@/contracts/domain";

export interface TimelineLane {
  alternative: AlternativeSummary;
  isLine: boolean;
  versions: VersionSummary[];
  /** The version this alternative was forked from (lives in another lane). */
  forkFrom: VersionSummary | null;
  head: VersionSummary | null;
}

export type TimelineLinkKind = "fork" | "adopt";

export interface TimelineLink {
  kind: TimelineLinkKind;
  from: string; // version id
  to: string; // version id, or `lane:<alternativeId>` when the alternative has no versions yet
}

export interface TimelineLayout {
  lanes: TimelineLane[];
  /** Version ids in global column order (by version number). */
  columns: string[];
  columnOf: ReadonlyMap<string, number>;
  laneOf: ReadonlyMap<string, number>;
  links: TimelineLink[];
  byId: ReadonlyMap<string, VersionSummary>;
}

const STATUS_ORDER: Record<AlternativeSummary["status"], number> = { open: 0, adopted: 1, archived: 2 };

function compareAlternatives(a: AlternativeSummary, b: AlternativeSummary): number {
  if (a.kind === "main" && b.kind !== "main") return -1;
  if (b.kind === "main" && a.kind !== "main") return 1;
  const s = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
  if (s !== 0) return s;
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1;
}

export function layoutTimeline(
  alternatives: readonly AlternativeSummary[],
  versions: readonly VersionSummary[],
  opts: { includeArchived?: boolean } = {},
): TimelineLayout {
  const byId = new Map(versions.map((v) => [v.id, v]));
  const sorted = [...versions].sort((a, b) => a.number - b.number);
  const visibleAlternatives = alternatives
    .filter((a) => opts.includeArchived || a.status !== "archived" || a.kind === "main")
    .sort(compareAlternatives);

  const lanes: TimelineLane[] = visibleAlternatives.map((alternative) => {
    const laneVersions = sorted.filter((v) => v.alternativeId === alternative.id);
    const head =
      (alternative.headVersionId ? byId.get(alternative.headVersionId) : undefined) ??
      laneVersions[laneVersions.length - 1] ??
      null;
    return {
      alternative,
      isLine: alternative.kind === "main",
      versions: laneVersions,
      forkFrom: alternative.forkedFromVersionId ? (byId.get(alternative.forkedFromVersionId) ?? null) : null,
      head,
    };
  });

  const laneIds = new Set(lanes.map((l) => l.alternative.id));
  const columns = sorted.filter((v) => laneIds.has(v.alternativeId)).map((v) => v.id);
  const columnOf = new Map(columns.map((id, i) => [id, i]));
  const laneOf = new Map<string, number>();
  lanes.forEach((lane, i) => lane.versions.forEach((v) => laneOf.set(v.id, i)));

  const links: TimelineLink[] = [];
  for (const lane of lanes) {
    if (lane.isLine || !lane.forkFrom || !columnOf.has(lane.forkFrom.id)) continue;
    const first = lane.versions[0];
    links.push({ kind: "fork", from: lane.forkFrom.id, to: first ? first.id : `lane:${lane.alternative.id}` });
  }
  for (const v of sorted) {
    if (v.origin === "adopt" && v.adoptedFromVersionId && columnOf.has(v.adoptedFromVersionId) && columnOf.has(v.id)) {
      links.push({ kind: "adopt", from: v.adoptedFromVersionId, to: v.id });
    }
  }

  return { lanes, columns, columnOf, laneOf, links, byId };
}

/**
 * Default "before" for comparing a version: its parent; for the first version of an alternative, the version it
 * was forked from; null for V1.
 */
export function defaultCompareBase(
  version: VersionSummary,
  byId: ReadonlyMap<string, VersionSummary>,
  alternatives: readonly AlternativeSummary[],
): VersionSummary | null {
  if (version.parentId) return byId.get(version.parentId) ?? null;
  const alt = alternatives.find((a) => a.id === version.alternativeId);
  if (alt?.forkedFromVersionId) return byId.get(alt.forkedFromVersionId) ?? null;
  return null;
}

/** Chronological pair (older first) from two selected versions. */
export function orderPair(a: VersionSummary, b: VersionSummary): [VersionSummary, VersionSummary] {
  return a.number <= b.number ? [a, b] : [b, a];
}
