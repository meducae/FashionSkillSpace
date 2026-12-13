/**
 * Scope-aware evidence (decision D-012, from atelier-product CR-1).
 * An approved version evidences only the skills a contributor actually demonstrated — derived
 * deterministically from the changes they authored within the reviewed span — intersected with the skills
 * their role can evidence. A colour-only change can never produce "silhouette design" evidence.
 * Pure and isomorphic. OWNER: lead.
 */
import type { StateChange } from "@/contracts/design-state";
import type { ProjectRole } from "@/contracts/roles";
import { ROLE_SKILLS, SKILLS, type SkillId } from "@/contracts/skills";

/** Skills demonstrated by a set of deterministic design-state changes. */
export function skillsFromChanges(changes: readonly StateChange[]): Set<SkillId> {
  const out = new Set<SkillId>();
  for (const c of changes) {
    switch (c.scope) {
      case "base":
        out.add("silhouette_design");
        out.add("digital_garment_build");
        break;
      case "part":
        switch (c.field) {
          case "color":
            out.add("colour_direction");
            break;
          case "material":
          case "pattern":
            out.add("textile_selection");
            out.add("material_realism");
            break;
          case "roughness":
          case "metalness":
          case "sheen":
          case "sheenColor":
          case "sheenRoughness":
            out.add("material_realism");
            break;
          case "visible":
            // Showing/hiding garment parts (e.g. removing a collar or sleeve) changes the silhouette.
            out.add("silhouette_design");
            break;
        }
        break;
      case "accessory":
        out.add("styling_composition");
        break;
      case "presentation":
        out.add("presentation_lighting");
        break;
    }
  }
  return out;
}

export interface EvidenceSkillContext {
  /** The role the contributor is credited with on the reviewed version(s). */
  role: ProjectRole;
  /**
   * Deterministic changes (diffStates vs parent) of the versions in the reviewed span that this
   * contributor authored or is credited on.
   */
  changes: readonly StateChange[];
  /** The approving decision scored the brief's evaluation criteria. */
  briefCriteriaScored: boolean;
  /** Distinct pieces in the project with at least one approved version, including this one. */
  approvedPiecesInProject: number;
  /** Distinct roles credited across the reviewed span. */
  rolesCreditedInSpan: number;
  /**
   * Fit notes this contributor wrote that were resolved within the reviewed span (D-014, product CR-6):
   * a model's fit assessment that led to an approved change is demonstrated `fit_assessment`.
   */
  resolvedFitNotes?: number;
}

/**
 * Skills one approved contribution evidences for one contributor, in taxonomy order.
 * Returns [] when nothing the contributor changed is evidence for their role — in that case no
 * `approved_version` evidence should be recorded for them (context skills never stand alone).
 */
export function evidenceSkills(ctx: EvidenceSkillContext): SkillId[] {
  const allowed = new Set<SkillId>(ROLE_SKILLS[ctx.role]);
  const fromWork = skillsFromChanges(ctx.changes);
  if ((ctx.resolvedFitNotes ?? 0) > 0) fromWork.add("fit_assessment");
  const demonstrated = [...fromWork].filter((s) => allowed.has(s));
  if (demonstrated.length === 0) return [];

  const skills = new Set<SkillId>(demonstrated);
  if (ctx.briefCriteriaScored && allowed.has("brief_interpretation")) skills.add("brief_interpretation");
  if (ctx.approvedPiecesInProject >= 2 && allowed.has("collection_coherence")) skills.add("collection_coherence");
  if (ctx.rolesCreditedInSpan >= 2 && allowed.has("collaboration")) skills.add("collaboration");
  return SKILLS.filter((s) => skills.has(s));
}
