/**
 * Colour story — prompt (garment builder, D-022). 2–3 short options for a base garment, each a fabric and a colour per
 * part, chosen ONLY from the listed library fabrics and colours (ids). Low effort, small context, no images.
 * Output schema: colourStorySchema. OWNER: atelier-ai.
 */
import type { Locale } from "@/contracts/domain";
import { bullets, jsonBlock, languageInstruction } from "./shared";

export interface ColourStoryPromptInput {
  context: Record<string, unknown>;
  hasBrief: boolean;
  locale: Locale;
}

export function buildColourStoryPrompt({ context, hasBrief, locale }: ColourStoryPromptInput): string {
  return [
    "You help a fashion designer style a base garment in a garment builder: every part can take one fabric and one colour.",
    "Propose colour stories the designer can preview on the 3D garment and keep with one click.",
    "",
    "# Your answer",
    bullets([
      "options: 2 or 3 colour stories that look clearly different from each other and from CONTEXT.currentLook.",
      'name: at most 40 characters, evocative and concrete ("Sand and walnut", "Night indigo").',
      "reason: ONE sentence, at most 140 characters, saying why the story works for this garment" + (hasBrief ? " and the brief." : "."),
      "parts: one entry per part the story changes. partId from CONTEXT.parts; fabricId from CONTEXT.fabrics or null to keep the part's fabric; colourId from CONTEXT.colours or null to keep its colour.",
      "A fabric with tintable = false has its own colours: adras and atlas are ikat, woven from yarn dyed before weaving, so no colour is applied to them: give it colourId null.",
      "Use ONLY the ids listed in CONTEXT. Never invent a fabric, a colour or a hex value.",
      ...(hasBrief
        ? ["CONTEXT.brief is the house's brief: build every story mainly from the brief's palette colours (ids brief-1, brief-2, …) and fabrics that suit its direction."]
        : []),
      "Think like a designer: one lead colour, one support, at most one accent; small parts (buttons, trims, collars) carry the accent.",
    ]),
    "",
    "# Rules",
    bullets([
      "You have no tools here: do not run commands, read files or browse. Answer directly with the JSON.",
      "No measurements, prices or claims about fit or construction: this is colour and fabric only.",
      languageInstruction(locale),
    ]),
    "",
    jsonBlock("CONTEXT", context),
  ].join("\n");
}
