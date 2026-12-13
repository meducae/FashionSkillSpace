/**
 * Colour story validation: every reference must exist — parts of the chosen garment, fabrics of the library, colours of
 * the builder's set or the brief's palette. A colour on a fabric with its own colours (non-tintable: adras/atlas ikat) is removed (the engine would
 * ignore it). Options that change nothing, or repeat an earlier option, are dropped. Everything removed is listed.
 * OWNER: atelier-ai.
 */
import type { ColourStory } from "@/contracts/ai";
import type { DesignState } from "@/contracts/design-state";
import type { Dropped } from "../structured";

export interface ColourStoryRefs {
  /** Part ids of the garment (manifest). */
  partIds: ReadonlySet<string>;
  /** Library fabric id → whether a colour tints it. */
  fabrics: ReadonlyMap<string, { tintable: boolean }>;
  /** Colour id → hex (builder set + brief palette). */
  colours: ReadonlyMap<string, string>;
  /** The look the person has now (the options are applied on top of it). */
  current: DesignState;
}

type Option = ColourStory["options"][number];

export function validateColourStory(story: ColourStory, refs: ColourStoryRefs): { output: ColourStory; dropped: Dropped[] } {
  const dropped: Dropped[] = [];
  const seen = new Set<string>();
  const options: Option[] = [];

  story.options.forEach((option, i) => {
    const path = `options[${i}]`;
    const parts: Option["parts"] = [];
    const used = new Set<string>();
    option.parts.forEach((entry, j) => {
      const at = `${path}.parts[${j}]`;
      if (!refs.partIds.has(entry.partId)) return void dropped.push({ path: at, reason: `unknown_part:${entry.partId}` });
      if (used.has(entry.partId)) return void dropped.push({ path: at, reason: `duplicate:${entry.partId}` });
      if (entry.fabricId !== null && !refs.fabrics.has(entry.fabricId)) return void dropped.push({ path: at, reason: `unknown_fabric:${entry.fabricId}` });
      if (entry.colourId !== null && !refs.colours.has(entry.colourId)) return void dropped.push({ path: at, reason: `unknown_colour:${entry.colourId}` });
      let colourId = entry.colourId;
      const fabricAfter = entry.fabricId ?? refs.current.parts[entry.partId]?.material ?? null;
      if (colourId !== null && fabricAfter !== null && refs.fabrics.get(fabricAfter)?.tintable === false) {
        dropped.push({ path: `${at}.colourId`, reason: `untintable_colour:${entry.partId}` });
        colourId = null;
      }
      if (entry.fabricId === null && colourId === null) return void dropped.push({ path: at, reason: `empty_op:${entry.partId}` });
      used.add(entry.partId);
      parts.push({ partId: entry.partId, fabricId: entry.fabricId, colourId });
    });

    // What the option would actually change on the current look.
    const effective = parts
      .map((p) => {
        const now = refs.current.parts[p.partId];
        const fabric = p.fabricId !== null && p.fabricId !== (now?.material ?? null) ? p.fabricId : null;
        const hex = p.colourId !== null ? refs.colours.get(p.colourId)!.toLowerCase() : null;
        const colour = hex !== null && hex !== (now?.color ?? "").toLowerCase() ? hex : null;
        return fabric || colour ? `${p.partId}:${fabric ?? "-"}:${colour ?? "-"}` : null;
      })
      .filter((x): x is string => x !== null)
      .sort()
      .join("|");
    if (!effective) return void dropped.push({ path, reason: `patch_noop:${option.id}` });
    if (seen.has(effective)) return void dropped.push({ path, reason: `duplicate:${option.id}` });
    seen.add(effective);
    options.push({ ...option, parts });
  });

  return { output: { options }, dropped };
}
