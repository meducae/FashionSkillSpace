/**
 * The landing band's "change the cloth" preview, as pure functions (display only — never saved).
 * The main-fabric group is the largest set of visible parts that share one fabric and colour as the designer set them
 * (body, front panel, placket…); trims in another fabric or colour (buttons) and hidden parts keep their own look.
 */
import type { DesignState, PartOverride } from "@/contracts/design-state";

const keyOf = (o: PartOverride) => `${o.material ?? ""}|${(o.color ?? "").toLowerCase()}`;

export function mainFabricGroup(parts: DesignState["parts"]): string[] {
  const styled = Object.entries(parts).filter(([, o]) => o.visible !== false && (o.material || o.color));
  if (styled.length === 0) return [];
  const groups = new Map<string, string[]>();
  for (const [id, o] of styled) groups.set(keyOf(o), [...(groups.get(keyOf(o)) ?? []), id]);
  // The largest group wins; on a tie, the group of the first styled part (designers list the main part first).
  let best = groups.get(keyOf(styled[0]![1]))!;
  for (const ids of groups.values()) if (ids.length > best.length) best = ids;
  return best;
}

/**
 * Applies a picked fabric and/or colour to every part of the group. A picked fabric shows as itself: the colour and
 * finish overrides tuned for the old cloth are dropped (pattern placement stays); a picked colour then tints it.
 */
export function previewWithFabric(state: DesignState, group: readonly string[], fabric: string | null, colour: string | null): DesignState {
  if (group.length === 0 || (!fabric && !colour)) return state;
  const parts = { ...state.parts };
  for (const id of group) {
    const part = parts[id] ?? {};
    const base: PartOverride = fabric ? { ...(part.pattern ? { pattern: part.pattern } : {}), material: fabric } : part;
    parts[id] = { ...base, ...(colour ? { color: colour } : {}) };
  }
  return { ...state, parts };
}
