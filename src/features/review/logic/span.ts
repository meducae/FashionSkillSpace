/** Versions a sign-off covers: from base (exclusive) to proposed (inclusive), oldest first. Pure. */
import type { AlternativeSummary, VersionSummary } from "@/contracts/domain";

export function reviewedSpan(
  proposedId: string,
  baseId: string | null,
  versions: readonly VersionSummary[],
  alternatives: readonly Pick<AlternativeSummary, "id" | "forkedFromVersionId">[],
): VersionSummary[] {
  const byId = new Map(versions.map((v) => [v.id, v]));
  const forkOf = new Map(alternatives.map((a) => [a.id, a.forkedFromVersionId]));
  const out: VersionSummary[] = [];
  let cur = byId.get(proposedId);
  for (let guard = 0; cur && guard < 1000; guard++) {
    if (cur.id === baseId) return out.reverse();
    out.push(cur);
    const parent = cur.parentId ?? forkOf.get(cur.alternativeId) ?? null;
    cur = parent ? byId.get(parent) : undefined;
  }
  // Base is not an ancestor (or there is none): the proposed version alone is what is being signed off.
  const proposed = byId.get(proposedId);
  return baseId === null ? out.reverse() : proposed ? [proposed] : [];
}
