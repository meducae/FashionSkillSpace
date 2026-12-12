/**
 * Skills taxonomy for Proof of Skill. Stable ids; labels/descriptions in messages/<locale>/skills.json.
 * Evidence carries skill ids; scores are computed from verified evidence only (docs/architecture.md §4).
 * OWNER: lead (content refinement by the product session through the lead).
 */
import type { ProjectRole } from "./roles";

export const SKILLS = [
  "silhouette_design",
  "colour_direction",
  "textile_selection",
  "material_realism",
  "digital_garment_build",
  "styling_composition",
  "art_direction",
  "brief_interpretation",
  "collection_coherence",
  "presentation_lighting",
  "fit_assessment",
  "critique",
  "collaboration",
] as const;
export type SkillId = (typeof SKILLS)[number];

/** Which skills an approved contribution in a given role can evidence. */
export const ROLE_SKILLS: Record<ProjectRole, readonly SkillId[]> = {
  designer: ["silhouette_design", "colour_direction", "brief_interpretation", "collection_coherence", "collaboration"],
  textile_specialist: ["textile_selection", "material_realism", "colour_direction", "collaboration"],
  "3d_artist": ["digital_garment_build", "material_realism", "presentation_lighting", "collaboration"],
  stylist: ["styling_composition", "colour_direction", "brief_interpretation", "collaboration"],
  photographer: ["presentation_lighting", "art_direction", "collaboration"],
  model: ["fit_assessment", "collaboration"],
  art_director: ["art_direction", "critique", "collection_coherence", "brief_interpretation"],
  brand_rep: ["critique", "brief_interpretation"],
  mentor: ["critique"],
};

export const SKILL_BANDS = ["emerging", "proficient", "advanced", "distinguished"] as const;
export type SkillBand = (typeof SKILL_BANDS)[number];
