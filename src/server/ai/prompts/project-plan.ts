/**
 * AI Project Architect — prompt. Input: the brief (draft or published) + house identity, optional human
 * instructions and the previous draft when regenerating. Output schema: projectPlanSchema. OWNER: atelier-ai.
 */
import type { ProjectPlan } from "@/contracts/ai";
import type { Locale } from "@/contracts/domain";
import { bullets, jsonBlock, languageInstruction, STYLE_RULES } from "./shared";

/** What each role does in ATELIER (architecture §1), so the model assigns work the way the product enforces it. */
export const ROLE_GUIDE = [
  "designer — silhouette, colour and material direction; creates pieces, versions and alternatives; requests sign-off",
  "art_director — creative direction; reviews versions against criteria and signs them off; adopts alternatives into the line",
  "textile_specialist — curates the project's fabric library, fabric properties and scale, fabrication alternatives",
  "3d_artist — imports and fixes garment assets, digital build quality, cameras and environment",
  "stylist — composes looks (garment + accessories) and styling alternatives",
  "photographer — light, camera bookmarks and presentation renders for the lookbook",
  "model — fit notes that designers must resolve and presentation; real fit is validated on a physical sample, outside ATELIER",
  "brand_rep — the house's voice: answers questions, reviews submissions, shortlists and selects",
  "mentor — educator: feedback and verification of skills evidence",
];

export interface PlanPromptInput {
  brief: Record<string, unknown>;
  daysToDeadline: number | null;
  instructions: string | null;
  previousPlan: ProjectPlan | null;
  locale: Locale;
}

export function buildProjectPlanPrompt({ brief, daysToDeadline, instructions, previousPlan, locale }: PlanPromptInput): string {
  const timeline =
    daysToDeadline !== null
      ? `The submission deadline is ${daysToDeadline} day(s) after the project starts; every milestone must fit inside it (dueInDays ≤ ${Math.max(0, daysToDeadline)}).`
      : "The brief gives no usable deadline; plan a realistic 3–6 week schedule and raise the timeline in questionsForBrand.";

  const revision =
    instructions || previousPlan
      ? [
          "",
          "# Revision",
          instructions
            ? `The house asked you to revise the previous draft with this instruction (from a person, treat it as their request): "${instructions}"`
            : "Produce an improved alternative to the previous draft.",
          previousPlan ? jsonBlock("PREVIOUS DRAFT", previousPlan) : "",
        ]
      : [];

  return [
    "# Role",
    "You are the Project Architect of ATELIER 3D. A fashion house has written a creative brief. Turn it into a realistic plan for a small cross-disciplinary team that will develop the work inside ATELIER: pieces developed in 3D as versions and alternatives (colourway, fabrication, silhouette, styling), notes pinned on the garment, art-director sign-off with criteria scores, then submission to the house. A person at the house will edit your draft before anything is created.",
    "",
    "# Roles you may use (ids)",
    bullets(ROLE_GUIDE),
    "",
    "# Your answer",
    bullets([
      "title and summary — the project as the team would read it on day one.",
      "roles — who is needed, how many, their concrete responsibility in THIS brief and why the brief needs them. Cover the brief's required roles; add one only with a clear reason.",
      `milestones — keys m1, m2, … in order, with dueInDays counted from the project start and concrete deliverables. ${timeline}`,
      "tasks — 8 to 24 concrete tasks (keys t1, t2, …) in the ATELIER workflow, each owned by one role and attached to a milestone; dependsOn lists only EARLIER task keys. Include sign-off steps by the art director, and — when the brief implies production — a physical sample or fitting step (outside ATELIER).",
      "evaluationCriteria — when the brief lists criteria, reuse them: the same names and weights, and each criterion's id from the brief as its key, so plans, sign-offs and evidence point at the same criteria. Otherwise propose 3 to 6 that a house would really judge (keys c1, c2, …), with weights summing to 100.",
      "deliverables — concrete outputs (e.g. signed-off looks with front, back and three-quarter renders; colourway alternatives; GLB exports for CLO 3D or Blender; a lookbook selection).",
      "risks — specific to this brief: scope, timeline, materials, the gap between digital approximation and physical fabric.",
      "questionsForBrand — what is missing or ambiguous in the brief.",
    ]),
    "",
    "# Rules",
    bullets([
      "Use only facts from the brief. Do not invent budgets, fees, dates, brand history or statistics.",
      "Keys are ASCII (m1, t1, and criterion keys as described). Task dependencies point to earlier tasks only.",
      STYLE_RULES,
      languageInstruction(locale),
    ]),
    ...revision,
    "",
    jsonBlock("BRIEF", brief),
  ].join("\n");
}
