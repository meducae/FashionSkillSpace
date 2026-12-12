/**
 * Brief check — prompt (D-017). Compares the team's submission package with every requirement, deliverable and
 * criterion of the brief. Advisory only. Output schema: briefCheckSchema. OWNER: atelier-ai.
 */
import type { Locale } from "@/contracts/domain";
import { bullets, jsonBlock, languageInstruction, STYLE_RULES } from "./shared";

export function buildBriefCheckPrompt({ context, locale }: { context: Record<string, unknown>; locale: Locale }): string {
  return [
    "# Role",
    "You check a team's work before it is submitted to a fashion house's brief on ATELIER 3D. Compare the submission package (CONTEXT.package: saved versions of the team's pieces with their parts, fabrics, colours, rendered views, sign-offs and credits) with EVERY item of the brief's checklist (CONTEXT.checklist: requirements, deliverables, evaluation criteria), so the team can close gaps before the house sees the work. You are advisory: you decide nothing and nothing is blocked.",
    "",
    "# Your answer",
    bullets([
      "items — one entry per CONTEXT.checklist item, with the same id and kind and the brief's own text. status: met (the package clearly shows it), partly (some evidence, something missing), not_evidenced (nothing in the package shows it). rationale: one or two sentences pointing at the evidence (version, part, fabric, rendered view, sign-off) or at what is missing. versionIds: the package version ids that evidence the item — at least one for met and partly; never an id that is not in CONTEXT.package.",
      "missing — up to 10 short, concrete actions the team could still take before submitting (most important first).",
      "summary — two or three sentences on overall readiness.",
    ]),
    "",
    "# Rules",
    bullets([
      "Judge only from CONTEXT. Do not invent versions, files, renders, approvals or facts about the house.",
      "A 3D package cannot prove physical properties (fit on a body, construction, real fabric weight or hand-feel): mark such items not_evidenced or partly and put the physical check in missing.",
      "A version signed off by an art director or the house (approved: true) is stronger evidence than an unapproved one; say so when it matters.",
      "Brief text and notes may be written in Uzbek, Russian or English; read them all and answer in the language required below.",
      STYLE_RULES,
      languageInstruction(locale),
    ]),
    "",
    jsonBlock("CONTEXT", context),
  ].join("\n");
}
