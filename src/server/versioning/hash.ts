/**
 * Version hashing and chain verification (architecture §3). OWNER: atelier-platform.
 *
 *   stateHash = sha256(stableStringify(canonicalizeState(state)))      — identical to hashState() in src/lib
 *   hash      = sha256(stableStringify({ stateHash, parentHash, designId, alternativeId, authorId, credits,
 *                                        note, origin, createdAt, provenance }))
 * `provenance` ({ aiRunId, restoredFromVersionId, adoptedFromVersionId }) extends the architecture's field list so
 * that origin links cannot be rewritten undetected either (decision D-platform-2).
 */
import { createHash } from "node:crypto";
import type { DesignState } from "@/contracts/design-state";
import type { VersionCredit, VersionOrigin } from "@/contracts/domain";
import { canonicalizeState, stableStringify } from "@/lib/design-state";

export function sha256Text(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Canonical JSON text of a state — what versions store and hash. */
export function canonicalStateText(state: DesignState): string {
  return stableStringify(canonicalizeState(state));
}

export function computeStateHash(state: DesignState): string {
  return sha256Text(canonicalStateText(state));
}

export interface ChainFields {
  stateHash: string;
  parentHash: string | null;
  designId: string;
  alternativeId: string;
  authorId: string;
  credits: VersionCredit[];
  note: string;
  origin: VersionOrigin;
  createdAt: string;
  aiRunId: string | null;
  restoredFromVersionId: string | null;
  adoptedFromVersionId: string | null;
}

export function computeVersionHash(f: ChainFields): string {
  return sha256Text(
    stableStringify({
      stateHash: f.stateHash,
      parentHash: f.parentHash,
      designId: f.designId,
      alternativeId: f.alternativeId,
      authorId: f.authorId,
      credits: f.credits.map((c) => ({ userId: c.userId, role: c.role, contribution: c.contribution })),
      note: f.note,
      origin: f.origin,
      createdAt: f.createdAt,
      provenance: {
        aiRunId: f.aiRunId,
        restoredFromVersionId: f.restoredFromVersionId,
        adoptedFromVersionId: f.adoptedFromVersionId,
      },
    }),
  );
}

/** Minimal row shape needed to verify a version and its ancestry. */
export interface ChainRow extends Omit<ChainFields, "stateHash"> {
  id: string;
  parentId: string | null;
  state: string;
  stateHash: string;
  hash: string;
}

/**
 * Verify versions against their stored hashes and their parents (memoised across a batch).
 * A version is "verified" only if its state re-hashes to stateHash, its fields re-hash to hash, its
 * parentHash equals the parent's stored hash, and the parent is itself verified — back to V1.
 */
export function createChainVerifier(rowsById: Map<string, ChainRow>, loadMissing?: (id: string) => ChainRow | undefined) {
  const memo = new Map<string, boolean>();

  function selfCheck(row: ChainRow): boolean {
    let state: DesignState;
    try {
      state = JSON.parse(row.state) as DesignState;
    } catch {
      return false;
    }
    if (computeStateHash(state) !== row.stateHash) return false;
    return computeVersionHash(row) === row.hash;
  }

  function verify(id: string): boolean {
    const known = memo.get(id);
    if (known !== undefined) return known;
    // Walk up iteratively (chains can be long), then resolve top-down.
    const path: ChainRow[] = [];
    let cursor: string | null = id;
    const seen = new Set<string>();
    while (cursor && !memo.has(cursor)) {
      if (seen.has(cursor)) {
        for (const r of path) memo.set(r.id, false); // cycle: corrupt data
        return false;
      }
      seen.add(cursor);
      const row: ChainRow | undefined = rowsById.get(cursor) ?? loadMissing?.(cursor);
      if (!row) {
        for (const r of path) memo.set(r.id, false);
        return false;
      }
      rowsById.set(row.id, row);
      path.push(row);
      cursor = row.parentId;
    }
    for (let i = path.length - 1; i >= 0; i--) {
      const row = path[i];
      let ok = selfCheck(row);
      if (ok && row.parentId) {
        const parent = rowsById.get(row.parentId);
        ok = !!parent && memo.get(parent.id) === true && parent.hash === row.parentHash;
      } else if (ok) {
        ok = row.parentHash === null;
      }
      memo.set(row.id, ok);
    }
    return memo.get(id) === true;
  }

  return { verify };
}
