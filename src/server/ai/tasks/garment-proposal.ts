/**
 * AI garment proposal (`garment_proposal`, D-023 · FDS brief §13): in /create's "Create a design", the designer
 * describes a garment (+ optionally a brief); the AI proposes a GarmentSpec for the parametric engine and a library
 * fabric/colour per region, with short notes on what was mapped and what is not supported. The server makes the spec
 * buildable (normalizeGarmentSpec, every repair listed) and keeps only regions, fabrics and colours that exist.
 * Nothing is persisted but the run: the person previews, keeps or discards in the builder. Private to the requester.
 * OWNER: atelier-ai.
 */
import sharp from "sharp";
import { garmentProposalSchema, type GarmentProposal } from "@/contracts/ai";
import { GARMENT_RULES, GARMENT_TYPES, SPEC_RANGES } from "@/contracts/garment";
import { AppError } from "@/server/errors";
import { readBrief } from "@/server/read/briefs";
import type { AiContextSummary, GarmentProposalRequest } from "@/features/ai/api-types";
import { fabricName, loadLibraryCatalog } from "../catalog";
import { imageForModel } from "../codex/images";
import { ownsReference } from "../references";
import type { CodexImage } from "../codex/runner";
import type { AiContextImage } from "../schema";
import { buildGarmentProposalPrompt } from "../prompts/garment-proposal";
import { validateGarmentProposal } from "../validate/garment-proposal";
import type { TaskDefinition, TaskEnv } from "./types";

interface Internal {
  fabrics: [string, { tintable: boolean }][];
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function loadBriefFor(env: TaskEnv, briefId: string | undefined) {
  if (!briefId) return null;
  const brief = readBrief(env.ctx, { id: env.subject.id }, briefId); // visibility: what this person may see
  if (!brief) throw new AppError("not_found", "brief not found");
  return brief;
}

/** The engine's real options per type, without the version marker (what the model may choose from). */
function typesForModel() {
  return Object.fromEntries(
    GARMENT_TYPES.map((type) => {
      const r = GARMENT_RULES[type];
      const { v: _v, ...preset } = r.preset;
      void _v;
      return [
        type,
        {
          necklines: r.necklines,
          closures: r.closures,
          hems: r.hems,
          cuffs: r.cuffs,
          chestPockets: r.chestPockets,
          hipPockets: r.hipPockets,
          panels: r.panels,
          lengthCm: r.length,
          sleeveLengthCm: r.sleeveLength,
          preset,
        },
      ];
    }),
  );
}

const MEASURES = {
  "body.length": `cm from the shoulder's high point to the hem at centre back (${SPEC_RANGES.length.join("–")}; cropped ≈ 45, hip ≈ 66, mid-thigh ≈ 85, knee ≈ 105)`,
  "body.ease": `cm added to a 96 cm chest (${SPEC_RANGES.ease.join("–")}): fitted ≈ 6, regular ≈ 12, relaxed ≈ 20, oversized ≈ 32`,
  "body.flare": `hem minus chest circumference in cm (${SPEC_RANGES.flare.join("–")}): negative = tapered, positive = A-line`,
  "body.shoulderDrop": `cm the shoulder seam drops down the arm (${SPEC_RANGES.shoulderDrop.join("–")}): 0 = set-in, 8+ = dropped shoulder`,
  "sleeve.length": `cm from the shoulder point (${SPEC_RANGES.sleeveLength.join("–")}; 0 = sleeveless, short ≈ 22, elbow ≈ 35, long ≈ 62)`,
  "sleeve.width": `ease at the bicep in cm (${SPEC_RANGES.sleeveWidth.join("–")}): slim ≈ 4, regular ≈ 9, wide ≈ 18`,
};

const REGIONS = {
  body: "always",
  yoke: "panels.yoke",
  "side-panels": "panels.side",
  sleeves: "sleeve.length > 0",
  "sleeve-stripes": "sleeves and panels.sleeveStripe",
  cuffs: "sleeves and a cuff other than none",
  collar: "neckline stand or shirt-collar",
  hood: "neckline hood",
  lapels: "neckline lapel",
  placket: "closure zip or buttons",
  pockets: "any chest or hip pocket",
  "hem-band": "hem rib",
  trim: "panels.edgeTrim",
  lining: "neckline hood or lapel, or any closure",
  hardware: "closure zip or buttons (zip teeth, buttons)",
};

export const garmentProposalTask: TaskDefinition<GarmentProposalRequest, GarmentProposal> = {
  kind: "garment_proposal",
  outputSchema: garmentProposalSchema,
  salvage: { look: true, notes: true },

  scope(env, input) {
    if (input.referenceHash && !ownsReference(env.ctx, env.subject.id, input.referenceHash)) throw new AppError("not_found", "reference not found");
    const brief = loadBriefFor(env, input.briefId);
    return { projectId: null, designId: null, versionId: null, briefId: brief?.id ?? null };
  },

  async build(env, input) {
    const brief = loadBriefFor(env, input.briefId);
    const fabrics = (await loadLibraryCatalog())?.materials ?? [];
    const context: Record<string, unknown> = {
      description: input.description,
      types: typesForModel(),
      measures: MEASURES,
      regions: REGIONS,
      fabrics: fabrics.map((f) => ({ id: f.id, name: fabricName(f, "en"), category: f.category, tintable: f.tintable })),
      brief: brief
        ? {
            title: brief.title,
            house: brief.brand.name,
            direction: clip(brief.creativeDirection, 500),
            palette: brief.identity.palette.map((hex, i) => ({ hex, name: brief.identity.paletteNames?.[i] ?? null })),
          }
        : null,
      // Never sent to the model (stripped in prompt()); kept for the summary the proposal card renders from.
      refs: {
        description: input.description,
        brief: brief ? { id: brief.id, title: brief.title, house: brief.brand.name } : null,
        fabricInfo: Object.fromEntries(
          fabrics.map((f) => [f.id, { name: fabricName(f, env.locale), thumbnail: f.thumbnail, color: f.defaults.color, tintable: f.tintable }]),
        ),
      },
    };
    const internal: Internal = { fabrics: fabrics.map((f) => [f.id, { tintable: f.tintable }]) };
    // The designer's reference image (already re-encoded at upload, ≤ 1024 px PNG): attached, never described in text.
    const views: AiContextImage[] = [];
    if (input.referenceHash && ownsReference(env.ctx, env.subject.id, input.referenceHash)) {
      const meta = await sharp(await env.ctx.blobs.read(input.referenceHash)).metadata().catch(() => null);
      if (meta?.width && meta.height) views.push({ view: "reference", blobHash: input.referenceHash, width: meta.width, height: meta.height, source: "reference" });
    }
    return { context, views, internal, stats: { fabrics: fabrics.length } };
  },

  async images(env, views) {
    const out: CodexImage[] = [];
    for (const v of views) {
      const { data, ext } = await imageForModel(await env.ctx.blobs.read(v.blobHash));
      out.push({ fileName: `reference.${ext}`, data });
    }
    return out;
  },

  prompt(built, input, locale) {
    const { refs: _refs, ...context } = built.context;
    void _refs;
    return buildGarmentProposalPrompt({ context, hasBrief: !!input.briefId, hasReference: built.views.length > 0, locale });
  },

  validate(output, built) {
    const internal = built.internal as Internal;
    const { output: valid, dropped } = validateGarmentProposal(output, { fabrics: new Map(internal.fabrics) });
    return { output: valid, dropped };
  },

  summarize(context, views): AiContextSummary {
    const refs = (context as { refs: Omit<Extract<AiContextSummary, { kind: "garment_proposal" }>, "kind" | "fabrics" | "reference"> }).refs;
    return { kind: "garment_proposal", ...refs, fabrics: Object.keys(refs.fabricInfo).length, reference: views.some((v) => v.source === "reference") };
  },
};
