/**
 * Validation for the brief check (D-017): every item must be one of the brief's own checklist items, `met` and
 * `partly` must cite at least one version of the submission package, and no item may cite a version outside the
 * package. Invalid items are dropped and reported; a mislabelled kind is corrected to the brief's own kind (the
 * id is authoritative) and reported. OWNER: atelier-ai.
 */
import type { BriefCheck } from "@/contracts/ai";
import type { Dropped } from "../structured";

export type BriefItemKind = BriefCheck["items"][number]["kind"];

export interface BriefCheckRefs {
  /** checklist item id → its kind (from the brief). */
  items: ReadonlyMap<string, BriefItemKind>;
  /** version ids in the submission package. */
  versionIds: ReadonlySet<string>;
}

export function validateBriefCheck(check: BriefCheck, refs: BriefCheckRefs): { output: BriefCheck; dropped: Dropped[] } {
  const dropped: Dropped[] = [];
  const seen = new Set<string>();
  const items: BriefCheck["items"] = [];
  check.items.forEach((item, i) => {
    const path = `items[${i}]`;
    const kind = refs.items.get(item.id);
    if (!kind) return void dropped.push({ path, reason: `unknown_item:${item.id}` });
    if (seen.has(item.id)) return void dropped.push({ path, reason: `duplicate:${item.id}` });
    const foreign = item.versionIds.find((v) => !refs.versionIds.has(v));
    if (foreign !== undefined) return void dropped.push({ path, reason: `foreign_version:${foreign}` });
    if (item.status !== "not_evidenced" && item.versionIds.length === 0) return void dropped.push({ path, reason: `uncited_status:${item.id}` });
    seen.add(item.id);
    if (kind !== item.kind) dropped.push({ path: `${path}.kind`, reason: `kind_corrected:${item.id}` });
    items.push({ ...item, kind, versionIds: [...new Set(item.versionIds)] });
  });
  return { output: { ...check, items }, dropped };
}
