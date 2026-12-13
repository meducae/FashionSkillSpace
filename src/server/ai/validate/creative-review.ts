/**
 * Reference validation for Creative Director output (architecture §6). Everything the model refers to must
 * exist: criteria, parts of the base asset, library fabrics, accessories in the state — and every proposal
 * must apply cleanly to the reviewed state and still pass `designStateSchema`. Invalid items are dropped and
 * reported, never "repaired" into something the model did not say. OWNER: atelier-ai.
 */
import { type CreativeReview } from "@/contracts/ai";
import { designStateSchema, type DesignState, type DesignStatePatch } from "@/contracts/design-state";
import { applyPatch, changedPartIds, diffStates } from "@/lib/design-state";
import type { Dropped } from "../structured";

export interface CreativeReviewRefs {
  /** Part ids of the base asset (manifest). */
  partIds: ReadonlySet<string>;
  /** Fabric ids in the library catalog. */
  fabricIds: ReadonlySet<string>;
  /** Accessory placement ids in the reviewed state. */
  accessoryIds: ReadonlySet<string>;
  /** CREATIVE_CRITERIA plus the brief's evaluation-criterion ids. */
  criterionIds: ReadonlySet<string>;
  /** The reviewed version's state (proposals are patches against it). */
  baseState: DesignState;
  /** The engine fits the dress form to this garment (true), does not (false) or was not asked (null). */
  dressFormFits?: boolean | null;
}

export interface ValidatedProposal {
  proposal: CreativeReview["proposals"][number];
  /** base + patch, validated. */
  state: DesignState;
  changedPartIds: string[];
}

export interface CreativeReviewValidation {
  output: CreativeReview;
  dropped: Dropped[];
  proposals: ValidatedProposal[];
}

function opProblems(patch: DesignStatePatch, refs: CreativeReviewRefs): string[] {
  const problems: string[] = [];
  for (const op of patch) {
    switch (op.op) {
      case "set_part":
        if (!refs.partIds.has(op.partId)) problems.push(`unknown_part:${op.partId}`);
        if (op.set.material !== undefined && !refs.fabricIds.has(op.set.material))
          problems.push(`unknown_fabric:${op.set.material}`);
        if (Object.keys(op.set).length === 0) problems.push(`empty_op:${op.partId}`);
        break;
      case "clear_part":
        if (!refs.partIds.has(op.partId)) problems.push(`unknown_part:${op.partId}`);
        break;
      case "set_presentation":
        // Camera framing is the viewer's choice, not a design decision the AI should version.
        if (op.set.camera !== undefined) problems.push("unsupported_field:camera");
        if (Object.keys(op.set).length === 0) problems.push("empty_op:presentation");
        // An unfitted form would be saved into the version and shown everywhere (QA-040): only when the engine fits it.
        if (op.set.mannequin === true && refs.dressFormFits !== true) problems.push("dress_form_unfitted");
        break;
      case "set_accessory_visible":
        if (!refs.accessoryIds.has(op.accessoryId)) problems.push(`unknown_accessory:${op.accessoryId}`);
        break;
    }
  }
  return problems;
}

export function validateCreativeReview(review: CreativeReview, refs: CreativeReviewRefs): CreativeReviewValidation {
  const dropped: Dropped[] = [];

  const seenCriteria = new Set<string>();
  const scores = review.scores.filter((score, i) => {
    if (!refs.criterionIds.has(score.criterionId)) {
      dropped.push({ path: `scores[${i}]`, reason: `unknown_criterion:${score.criterionId}` });
      return false;
    }
    if (seenCriteria.has(score.criterionId)) {
      dropped.push({ path: `scores[${i}]`, reason: `duplicate:${score.criterionId}` });
      return false;
    }
    seenCriteria.add(score.criterionId);
    return true;
  });

  const seenObservations = new Set<string>();
  const observations = review.observations.filter((o, i) => {
    // A reference to a part that does not exist usually means the model described something that is not on
    // the garment — drop the whole observation rather than re-anchoring it.
    if (o.partId !== null && !refs.partIds.has(o.partId)) {
      dropped.push({ path: `observations[${i}]`, reason: `unknown_part:${o.partId}` });
      return false;
    }
    if (seenObservations.has(o.id)) {
      dropped.push({ path: `observations[${i}]`, reason: `duplicate:${o.id}` });
      return false;
    }
    seenObservations.add(o.id);
    return true;
  });

  const seenProposals = new Set<string>();
  const proposals: ValidatedProposal[] = [];
  review.proposals.forEach((proposal, i) => {
    const path = `proposals[${i}]`;
    if (seenProposals.has(proposal.id)) {
      dropped.push({ path, reason: `duplicate:${proposal.id}` });
      return;
    }
    const problems = opProblems(proposal.patch, refs);
    if (problems.length > 0) {
      dropped.push({ path, reason: problems[0] });
      return;
    }
    const next = applyPatch(refs.baseState, proposal.patch);
    const parsed = designStateSchema.safeParse(next);
    if (!parsed.success) {
      dropped.push({ path, reason: "patch_invalid" });
      return;
    }
    if (diffStates(refs.baseState, parsed.data).length === 0) {
      dropped.push({ path, reason: "patch_noop" });
      return;
    }
    seenProposals.add(proposal.id);
    proposals.push({ proposal, state: parsed.data, changedPartIds: changedPartIds(refs.baseState, parsed.data) });
  });

  return {
    output: { ...review, scores, observations, proposals: proposals.map((p) => p.proposal) },
    dropped,
    proposals,
  };
}
