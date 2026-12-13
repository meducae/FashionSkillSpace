/**
 * Pure, isomorphic formatting helpers for the AI components (no React, no i18n calls — they return
 * structured entries that components render with next-intl). OWNER: atelier-ai.
 */
import type { AiRunKind, AiStepKey } from "@/contracts/ai";
import type { DesignStatePatch, PartOverride } from "@/contracts/design-state";

/** The steps each kind goes through, in order (pending steps are shown muted until they really happen). */
export const KIND_STEPS: Record<AiRunKind, AiStepKey[]> = {
  creative_review: ["context", "views", "dispatch", "reasoning", "output", "schema", "references", "persist"],
  project_plan: ["context", "dispatch", "reasoning", "output", "schema", "references", "persist"],
  talent_match: ["context", "dispatch", "reasoning", "output", "schema", "references", "persist"],
  change_note: ["context", "dispatch", "reasoning", "output", "schema", "references", "persist"],
  brief_check: ["context", "dispatch", "reasoning", "output", "schema", "references", "persist"],
  colour_story: ["context", "dispatch", "reasoning", "output", "schema", "references", "persist"],
  garment_proposal: ["context", "views", "dispatch", "reasoning", "output", "schema", "references", "persist"],
};

export type StepParams = Record<string, string | number>;

/** AiRunStep.detail is a JSON object of language-neutral facts (D-ai-5). Unknown/legacy text is ignored. */
export function parseStepDetail(detail: string | undefined): StepParams {
  if (!detail) return {};
  try {
    const value = JSON.parse(detail) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).filter(
        (e): e is [string, string | number] => typeof e[1] === "string" || typeof e[1] === "number",
      ),
    );
  } catch {
    return {};
  }
}

/** Stat keys the context step reports, in display order. */
export const CONTEXT_STAT_KEYS = [
  "parts",
  "changes",
  "fabrics",
  "notes",
  "decisions",
  "pieces",
  "criteria",
  "roles",
  "requirements",
  "candidates",
  "evidence",
  "versions",
  "items",
  "colours",
] as const;

export const KNOWN_DROP_CODES = new Set([
  "unknown_part",
  "unknown_fabric",
  "unknown_accessory",
  "unknown_criterion",
  "unsupported_field",
  "empty_op",
  "patch_invalid",
  "patch_noop",
  "duplicate",
  "schema_item_invalid",
  "trimmed",
  "over_limit",
  "unknown_milestone",
  "unknown_dependency",
  "dependency_self",
  "dependency_duplicate",
  "dependency_cycle",
  "weights_normalised",
  "unknown_candidate",
  "foreign_evidence",
  "no_valid_reasons",
  "unknown_item",
  "foreign_version",
  "uncited_status",
  "kind_corrected",
  "dress_form_unfitted",
  "unknown_colour",
  "untintable_colour",
  "spec_repaired",
  "region_absent",
  "colour_invalid",
]);

/** `code:detail` → { code, ref }. Unknown codes map to "other" with the raw reason as ref. */
export function parseDropReason(reason: string): { code: string; ref: string } {
  const at = reason.indexOf(":");
  const code = at < 0 ? reason : reason.slice(0, at);
  const ref = at < 0 ? "" : reason.slice(at + 1);
  if (!KNOWN_DROP_CODES.has(code)) return { code: "other", ref: reason };
  // schema details are developer text; never show them raw
  return { code, ref: code === "schema_item_invalid" ? "" : ref };
}

/* ------------------------------------------------------------------ */
/* Proposal patches → display entries                                  */
/* ------------------------------------------------------------------ */

export type ChangeEntry =
  | { kind: "part"; partId: string; field: "fabric"; value: string; fabricId: string }
  | { kind: "part"; partId: string; field: "color" | "sheenColor"; value: string; swatch: string }
  | { kind: "part"; partId: string; field: "roughness" | "metalness" | "sheen" | "sheenRoughness"; value: string }
  | { kind: "part"; partId: string; field: "pattern"; scale: number; rotation: number }
  | { kind: "part"; partId: string; field: "visible"; value: "true" | "false" }
  | { kind: "clear"; partId: string; fields: string[] }
  | { kind: "presentation"; field: "environment"; value: string }
  | { kind: "presentation"; field: "exposure"; value: string }
  | { kind: "presentation"; field: "background"; value: string; swatch: string }
  | { kind: "presentation"; field: "mannequin"; value: "true" | "false" }
  | { kind: "accessory"; accessoryId: string; value: "true" | "false" };

const pct = (n: number) => `${Math.round(n * 100)}%`;

function partEntries(partId: string, set: PartOverride, fabricName: (id: string) => string): ChangeEntry[] {
  const out: ChangeEntry[] = [];
  if (set.material !== undefined) out.push({ kind: "part", partId, field: "fabric", value: fabricName(set.material), fabricId: set.material });
  if (set.color !== undefined) out.push({ kind: "part", partId, field: "color", value: set.color.toLowerCase(), swatch: set.color.toLowerCase() });
  if (set.sheenColor !== undefined)
    out.push({ kind: "part", partId, field: "sheenColor", value: set.sheenColor.toLowerCase(), swatch: set.sheenColor.toLowerCase() });
  for (const field of ["roughness", "metalness", "sheen", "sheenRoughness"] as const) {
    const v = set[field];
    if (v !== undefined) out.push({ kind: "part", partId, field, value: pct(v) });
  }
  if (set.pattern !== undefined)
    out.push({ kind: "part", partId, field: "pattern", scale: Math.round(set.pattern.scale * 100) / 100, rotation: Math.round(set.pattern.rotation) });
  if (set.visible !== undefined) out.push({ kind: "part", partId, field: "visible", value: set.visible ? "true" : "false" });
  return out;
}

export function describePatch(patch: DesignStatePatch, fabricName: (id: string) => string): ChangeEntry[] {
  const out: ChangeEntry[] = [];
  for (const op of patch) {
    switch (op.op) {
      case "set_part":
        out.push(...partEntries(op.partId, op.set, fabricName));
        break;
      case "clear_part":
        out.push({ kind: "clear", partId: op.partId, fields: [...op.fields] });
        break;
      case "set_presentation": {
        const s = op.set;
        if (s.environment !== undefined) out.push({ kind: "presentation", field: "environment", value: s.environment });
        if (s.exposure !== undefined) out.push({ kind: "presentation", field: "exposure", value: String(Math.round(s.exposure * 100) / 100) });
        if (s.background !== undefined)
          out.push({ kind: "presentation", field: "background", value: s.background.toLowerCase(), swatch: s.background.toLowerCase() });
        if (s.mannequin !== undefined) out.push({ kind: "presentation", field: "mannequin", value: s.mannequin ? "true" : "false" });
        break;
      }
      case "set_accessory_visible":
        out.push({ kind: "accessory", accessoryId: op.accessoryId, value: op.visible ? "true" : "false" });
        break;
    }
  }
  return out;
}

/** Group entries by the part (or presentation/accessory) they touch, keeping first-seen order. */
export function groupEntries(entries: ChangeEntry[]): { key: string; target: { kind: "part" | "presentation" | "accessory"; id: string | null }; entries: ChangeEntry[] }[] {
  const groups = new Map<string, { key: string; target: { kind: "part" | "presentation" | "accessory"; id: string | null }; entries: ChangeEntry[] }>();
  for (const e of entries) {
    const target =
      e.kind === "part" || e.kind === "clear"
        ? { kind: "part" as const, id: e.partId }
        : e.kind === "accessory"
          ? { kind: "accessory" as const, id: e.accessoryId }
          : { kind: "presentation" as const, id: null };
    const key = `${target.kind}:${target.id ?? ""}`;
    const group = groups.get(key) ?? { key, target, entries: [] };
    group.entries.push(e);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function clampText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
