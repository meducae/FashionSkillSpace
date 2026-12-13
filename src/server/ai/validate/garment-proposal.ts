/**
 * Garment proposal validation (D-023, FDS brief §13). The spec is made buildable: `v` is added, normalizeGarmentSpec
 * clamps every measurement to the type's range and replaces options the type does not offer, the result must parse
 * with garmentSpecSchema and have no garmentIssues. Every change is listed (`spec_repaired:<path>`). The look keeps
 * only regions the normalised spec really has, library fabrics, #rrggbb colours, and no colour on a fabric with its own
 * colours (non-tintable: adras/atlas ikat, woven from dyed yarn).
 * OWNER: atelier-ai.
 */
import type { GarmentProposal } from "@/contracts/ai";
import { garmentIssues, garmentSpecSchema, normalizeGarmentSpec, regionsFor, type GarmentSpec } from "@/contracts/garment";
import type { Dropped } from "../structured";

export interface GarmentProposalRefs {
  /** Library fabric id → whether a colour tints it. */
  fabrics: ReadonlyMap<string, { tintable: boolean }>;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Leaf paths whose value differs between two plain objects ("body.length", "panels.yoke", …). */
function changedPaths(before: unknown, after: unknown, path = ""): string[] {
  if (typeof before !== "object" || before === null || typeof after !== "object" || after === null) {
    return Object.is(before, after) ? [] : [path];
  }
  const keys = new Set([...Object.keys(before as object), ...Object.keys(after as object)]);
  return [...keys].flatMap((k) =>
    changedPaths((before as Record<string, unknown>)[k], (after as Record<string, unknown>)[k], path ? `${path}.${k}` : k),
  );
}

export function validateGarmentProposal(
  proposal: GarmentProposal,
  refs: GarmentProposalRefs,
): { output: GarmentProposal; dropped: Dropped[]; spec: GarmentSpec } {
  const dropped: Dropped[] = [];

  // 1. The spec: buildable by construction, every repair listed.
  const raw: GarmentSpec = { v: 1, ...proposal.spec };
  const spec = normalizeGarmentSpec(raw);
  for (const path of changedPaths(raw, spec)) dropped.push({ path: `spec.${path}`, reason: `spec_repaired:${path}` });
  const parsed = garmentSpecSchema.parse(spec); // normalize guarantees the ranges; a failure here is a bug, not model output
  if (garmentIssues(parsed).length) throw new Error(`normalizeGarmentSpec left issues: ${JSON.stringify(garmentIssues(parsed))}`);

  // 2. The look: only regions this spec has, only library fabrics, only #rrggbb colours.
  const regions = new Set(regionsFor(parsed));
  const seen = new Set<string>();
  const look: GarmentProposal["look"] = [];
  proposal.look.forEach((entry, i) => {
    const at = `look[${i}]`;
    if (seen.has(entry.region)) return void dropped.push({ path: at, reason: `duplicate:${entry.region}` });
    if (!regions.has(entry.region)) return void dropped.push({ path: at, reason: `region_absent:${entry.region}` });
    let fabricId = entry.fabricId;
    if (fabricId !== null && !refs.fabrics.has(fabricId)) {
      dropped.push({ path: `${at}.fabricId`, reason: `unknown_fabric:${fabricId}` });
      fabricId = null;
    }
    let colour = entry.colour;
    if (colour !== null && !HEX.test(colour)) {
      dropped.push({ path: `${at}.colour`, reason: `colour_invalid:${colour}` });
      colour = null;
    }
    if (colour !== null && fabricId !== null && refs.fabrics.get(fabricId)?.tintable === false) {
      dropped.push({ path: `${at}.colour`, reason: `untintable_colour:${entry.region}` });
      colour = null;
    }
    if (fabricId === null && colour === null) return void dropped.push({ path: at, reason: `empty_op:${entry.region}` });
    seen.add(entry.region);
    look.push({ region: entry.region, fabricId, colour: colour?.toLowerCase() ?? null });
  });

  const { v: _v, ...specOut } = parsed;
  void _v;
  return { output: { spec: specOut, look, notes: proposal.notes.map((n) => n.trim()).filter(Boolean).slice(0, 6) }, dropped, spec: parsed };
}
