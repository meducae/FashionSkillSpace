/**
 * Change note — prompt. Narrates the deterministic diff (computed by diffStates, humanised by the server)
 * into an editable design-note draft. Low effort, small context. Output schema: changeNoteSchema.
 * OWNER: atelier-ai.
 */
import type { Locale } from "@/contracts/domain";
import { bullets, jsonBlock, languageInstruction } from "./shared";

export interface ChangeNotePromptInput {
  context: Record<string, unknown>;
  locale: Locale;
}

export function buildChangeNotePrompt({ context, locale }: ChangeNotePromptInput): string {
  return [
    "Write the design note for a new version of a garment in ATELIER 3D, as its designer would write it in the version history.",
    "CONTEXT.changes is the exact list of changes from the previous version, computed by the system.",
    "",
    bullets([
      "1 to 3 short sentences that say what changed (e.g. \"Shell switched to silk satin; lining toned down to walnut brown (#6b4f3a).\").",
      "Use the part names and fabric names from CONTEXT. Name colours in words with the hex in brackets.",
      "Mention every change, grouping similar ones. When there are many, summarise by part.",
      "Do not invent reasons or intentions. If CONTEXT.intent is given, weave it in as the author's reason.",
      "If CONTEXT.addresses lists notes this version answers, say so briefly by author and subject (e.g. \"answering Akmal's note on the neckline\"). Notes may be in another language; refer to them in the answer language.",
      "No marketing language, no emoji. At most 600 characters.",
      languageInstruction(locale),
    ]),
    "",
    jsonBlock("CONTEXT", context),
  ].join("\n");
}
