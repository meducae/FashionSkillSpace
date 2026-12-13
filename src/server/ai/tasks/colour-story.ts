/**
 * AI colour story (`colour_story`, D-022): inside the garment builder, before any project or version exists. The person
 * sends the base garment and its current, unsaved look (+ the brief when started from one); the AI proposes 2–3 short
 * options of library fabrics and colours per part. Nothing is persisted but the run: the person previews and keeps an
 * option in the builder, and V1 is saved only when the piece is created. Private to the requester. OWNER: atelier-ai.
 */
import { colourStorySchema, type ColourStory } from "@/contracts/ai";
import type { DesignState } from "@/contracts/design-state";
import { AppError } from "@/server/errors";
import { readBrief } from "@/server/read/briefs";
import { readLibraryAssets } from "@/server/read/designs";
import { BUILDER_COLOURS } from "@/features/create/colours";
import type { AiContextSummary, ColourStoryRequest } from "@/features/ai/api-types";
import { fabricName, loadLibraryCatalog } from "../catalog";
import { buildColourStoryPrompt } from "../prompts/colour-story";
import { validateColourStory } from "../validate/colour-story";
import type { TaskDefinition, TaskEnv } from "./types";

interface Internal {
  partIds: string[];
  fabrics: [string, { tintable: boolean }][];
  colours: [string, string][];
  current: DesignState;
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function loadGarment(env: TaskEnv, input: ColourStoryRequest) {
  const garment = readLibraryAssets(env.ctx, "garment").find((a) => a.libraryId === input.garmentId);
  if (!garment || garment.manifest.parts.length === 0) throw new AppError("not_found", "garment not found");
  if (input.state.base.assetId !== garment.id) throw new AppError("invalid_input", "the look is not on this garment");
  return garment;
}

function loadBriefFor(env: TaskEnv, briefId: string | undefined) {
  if (!briefId) return null;
  const brief = readBrief(env.ctx, { id: env.subject.id }, briefId); // visibility: what this person may see
  if (!brief) throw new AppError("not_found", "brief not found");
  return brief;
}

export const colourStoryTask: TaskDefinition<ColourStoryRequest, ColourStory> = {
  kind: "colour_story",
  outputSchema: colourStorySchema,
  salvage: { options: { parts: true } },

  scope(env, input) {
    loadGarment(env, input);
    const brief = loadBriefFor(env, input.briefId);
    return { projectId: null, designId: null, versionId: null, briefId: brief?.id ?? null };
  },

  async build(env, input) {
    const garment = loadGarment(env, input);
    const brief = loadBriefFor(env, input.briefId);
    const catalog = await loadLibraryCatalog();
    const fabrics = catalog?.materials ?? [];
    const fabricById = new Map(fabrics.map((f) => [f.id, f]));

    const palette = brief ? brief.identity.palette.map((hex, i) => ({ id: `brief-${i + 1}`, hex, name: brief.identity.paletteNames?.[i] ?? null })) : [];
    const colours = [...palette.map((p) => ({ id: p.id, name: p.name, hex: p.hex })), ...BUILDER_COLOURS.map(([key, hex]) => ({ id: key, name: key, hex }))];

    const parts = garment.manifest.parts.map((p) => {
      const now = input.state.parts[p.id];
      const fabric = now?.material ? fabricById.get(now.material) : undefined;
      return {
        id: p.id,
        name: p.name || p.id,
        currentFabric: fabric ? fabricName(fabric, env.locale) : null,
        currentColour: now?.color ?? (fabric ? null : p.baseColor),
      };
    });

    const context: Record<string, unknown> = {
      garment: { name: garment.names?.[env.locale] || garment.name, category: garment.category },
      parts: parts.map((p) => ({ id: p.id, name: p.name })),
      currentLook: parts.map((p) => ({ part: p.id, fabric: p.currentFabric, colour: p.currentColour })),
      fabrics: fabrics.map((f) => ({ id: f.id, name: fabricName(f, env.locale), category: f.category, colour: f.defaults.color, tintable: f.tintable })),
      colours: colours.map((c) => ({ id: c.id, name: c.name, hex: c.hex })),
      brief: brief
        ? {
            title: brief.title,
            house: brief.brand.name,
            direction: clip(brief.creativeDirection, 500),
            palette: palette.map((p) => ({ id: p.id, name: p.name, hex: p.hex })),
          }
        : null,
      // Never sent to the model (stripped in prompt()); kept for the summary the cards render from.
      refs: {
        garment: { id: garment.libraryId, name: garment.names?.[env.locale] || garment.name },
        brief: brief ? { id: brief.id, title: brief.title, house: brief.brand.name } : null,
        partNames: Object.fromEntries(parts.map((p) => [p.id, p.name])),
        fabricInfo: Object.fromEntries(
          fabrics.map((f) => [f.id, { name: fabricName(f, env.locale), thumbnail: f.thumbnail, color: f.defaults.color, tintable: f.tintable }]),
        ),
        colourInfo: Object.fromEntries(
          colours.map((c) => [c.id, { hex: c.hex, source: c.id.startsWith("brief-") ? "brief" : "builder", name: c.id.startsWith("brief-") ? c.name : null }]),
        ),
      },
    };

    const internal: Internal = {
      partIds: parts.map((p) => p.id),
      fabrics: fabrics.map((f) => [f.id, { tintable: f.tintable }]),
      colours: colours.map((c) => [c.id, c.hex]),
      current: input.state,
    };
    return { context, views: [], internal, stats: { parts: parts.length, fabrics: fabrics.length, colours: colours.length } };
  },

  prompt(built, input, locale) {
    const { refs: _refs, ...context } = built.context;
    void _refs;
    return buildColourStoryPrompt({ context, hasBrief: !!input.briefId, locale });
  },

  validate(output, built) {
    const internal = built.internal as Internal;
    return validateColourStory(output, {
      partIds: new Set(internal.partIds),
      fabrics: new Map(internal.fabrics),
      colours: new Map(internal.colours),
      current: internal.current,
    });
  },

  summarize(context): AiContextSummary {
    const refs = (context as { refs: Omit<Extract<AiContextSummary, { kind: "colour_story" }>, "kind" | "parts" | "fabrics" | "colours"> })
      .refs;
    return {
      kind: "colour_story",
      ...refs,
      parts: Object.keys(refs.partNames).length,
      fabrics: Object.keys(refs.fabricInfo).length,
      colours: Object.keys(refs.colourInfo).length,
    };
  },
};
