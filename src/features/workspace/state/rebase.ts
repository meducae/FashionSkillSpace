/**
 * Conflict help for optimistic concurrency (409 on "Save version").
 *
 * When someone else saved a version on the same line while you worked, your changes (base → mine) and theirs
 * (base → theirs) are compared field by field. Changes to different fields can be combined deterministically onto
 * their version; the same field changed to different values is a real conflict that a person must decide
 * (or save as an alternative). Nothing here is automatic: the UI shows the result for review before saving.
 */
import type { AccessoryPlacement, DesignState, Presentation, StateChange } from "@/contracts/design-state";
import { diffStates, stableStringify } from "@/lib/design-state";
import { setPartFields } from "./edits";

/** The unit two people can collide on. Accessories are treated as one unit (placement + parts). */
export function changeTarget(change: StateChange): string {
  switch (change.scope) {
    // A created garment's spec and its generated base are one decision (the base is built from the spec, D-023): they
    // travel together. If both sides changed either, it is one conflict for a person to decide, never a mix of one
    // side's spec with the other side's geometry.
    case "base":
    case "garment":
      return "base";
    case "part":
      return `part:${change.partId}:${change.field}`;
    case "accessory":
      return `accessory:${change.accessoryId}`;
    case "presentation":
      return `presentation:${change.field}`;
  }
}

export interface RebaseConflict {
  target: string;
  mine: StateChange[];
  theirs: StateChange[];
}

export interface RebaseResult {
  /** Their version with my non-conflicting changes applied. */
  state: DesignState;
  /** My changes that were carried over. */
  applied: StateChange[];
  /** Targets both sides changed differently (left as in their version). */
  conflicts: RebaseConflict[];
}

function groupByTarget(changes: StateChange[]): Map<string, StateChange[]> {
  const map = new Map<string, StateChange[]>();
  for (const c of changes) {
    const key = changeTarget(c);
    const list = map.get(key);
    if (list) list.push(c);
    else map.set(key, [c]);
  }
  return map;
}

/** Split a target back into scope / id / field. Ids may contain ":"; field names never do. */
function parseTarget(target: string): [scope: string, id: string | undefined, field: string | undefined] {
  const i = target.indexOf(":");
  if (i < 0) return [target, undefined, undefined];
  const scope = target.slice(0, i);
  const rest = target.slice(i + 1);
  if (scope !== "part") return [scope, rest, undefined];
  const j = rest.lastIndexOf(":");
  return [scope, rest.slice(0, j), rest.slice(j + 1)];
}

/** Value a side ended with for one target (used to detect "both made the same change"). */
function targetValue(state: DesignState, target: string): string {
  const [scope, id, field] = parseTarget(target);
  if (scope === "base") return stableStringify({ base: state.base, garment: state.garment ?? null });
  if (scope === "part") {
    const part = state.parts[id!] as Record<string, unknown> | undefined;
    return stableStringify(part?.[field!] ?? null);
  }
  if (scope === "accessory") return stableStringify(state.accessories.find((a) => a.id === id) ?? null);
  return stableStringify((state.presentation as Record<string, unknown>)[id!] ?? null);
}

function applyTarget(onto: DesignState, from: DesignState, target: string): DesignState {
  const [scope, id, field] = parseTarget(target);
  if (scope === "base") {
    const next: DesignState = { ...onto, base: { ...from.base } };
    if (from.garment) next.garment = structuredClone(from.garment);
    else delete next.garment;
    return next;
  }
  if (scope === "part") {
    const value = (from.parts[id!] as Record<string, unknown> | undefined)?.[field!];
    return setPartFields(onto, id!, { [field!]: value === undefined ? undefined : structuredClone(value) });
  }
  if (scope === "accessory") {
    const mine = from.accessories.find((a) => a.id === id) ?? null;
    const rest = onto.accessories.filter((a) => a.id !== id);
    const accessories: AccessoryPlacement[] = mine ? [...rest, structuredClone(mine)] : rest;
    return { ...onto, accessories };
  }
  const key = id as keyof Presentation;
  const presentation = { ...onto.presentation } as Record<string, unknown>;
  const value = (from.presentation as Record<string, unknown>)[key];
  if (value === undefined) delete presentation[key];
  else presentation[key] = structuredClone(value);
  return { ...onto, presentation: presentation as Presentation };
}

export function rebaseOnto(base: DesignState, mine: DesignState, theirs: DesignState): RebaseResult {
  const myChanges = groupByTarget(diffStates(base, mine));
  const theirChanges = groupByTarget(diffStates(base, theirs));
  let state = theirs;
  const applied: StateChange[] = [];
  const conflicts: RebaseConflict[] = [];

  for (const [target, changes] of myChanges) {
    const other = theirChanges.get(target);
    if (other) {
      // Both touched it: fine if both ended at the same value, otherwise a person decides.
      if (targetValue(mine, target) !== targetValue(theirs, target)) {
        conflicts.push({ target, mine: changes, theirs: other });
      }
      continue;
    }
    state = applyTarget(state, mine, target);
    applied.push(...changes);
  }
  return { state, applied, conflicts };
}
