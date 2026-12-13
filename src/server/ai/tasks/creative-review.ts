/**
 * AI Creative Director (`creative_review`): reviews one saved version against the brief with its rendered
 * views; proposals become `ai_proposals` that a human previews in 3D and accepts or rejects. OWNER: atelier-ai.
 */
import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { CREATIVE_CRITERIA, creativeReviewSchema, type CreativeReview } from "@/contracts/ai";
import type { DesignState, PartOverride, StandardView } from "@/contracts/design-state";
import { diffStates } from "@/lib/design-state";
import { imageForModel } from "../codex/images";
import { newId } from "@/lib/ids";
import { requireProject } from "@/server/authz";
import {
  alternatives,
  blobs,
  brands,
  briefs,
  designs,
  notes,
  projects,
  reviewDecisions,
  reviews,
  versionPreviews,
  versions,
} from "@/server/db/schema";
import { blobUrl, loadAssetRows, parseState } from "@/server/dto/versions";
import { AppError } from "@/server/errors";
import type { CreativeReviewRequest } from "@/features/ai/api-types";
import { fabricIndex, fabricName, loadLibraryCatalog } from "../catalog";
import type { CodexImage } from "../codex/runner";
import { describeOverride, humanizeChanges, type NameLookup } from "../humanize";
import { buildCreativeReviewPrompt } from "../prompts/creative-review";
import { aiProposals, isRenderedView, type AiContextImage } from "../schema";
import { validateCreativeReview, type ValidatedProposal } from "../validate/creative-review";
import type { TaskDefinition, TaskEnv } from "./types";

const VIEW_ORDER: StandardView[] = ["front", "three_quarter", "back", "left", "right", "detail"];
const MAX_VIEWS = 4;

interface Internal {
  baseState: DesignState;
  projectId: string;
  designId: string;
  versionId: string;
  partIds: string[];
  fabricIds: string[];
  accessoryIds: string[];
  criterionIds: string[];
  dressFormFits?: boolean | null;
}

const clip = (text: string | null | undefined, max: number) =>
  !text ? "" : text.length > max ? `${text.slice(0, max - 1)}…` : text;

function loadTarget(env: TaskEnv, versionId: string) {
  const db = env.ctx.db;
  const version = db.select().from(versions).where(eq(versions.id, versionId)).get();
  if (!version) throw new AppError("not_found", "version not found");
  const design = db.select().from(designs).where(eq(designs.id, version.designId)).get();
  if (!design) throw new AppError("not_found", "version not found");
  return { version, design };
}

export const creativeReviewTask: TaskDefinition<CreativeReviewRequest, CreativeReview> = {
  kind: "creative_review",
  outputSchema: creativeReviewSchema,
  salvage: { scores: true, observations: true, proposals: true, outOfScope: true },

  scope(env, input) {
    const { version, design } = loadTarget(env, input.versionId);
    requireProject(env.ctx.db, env.subject, design.projectId, "ai.use");
    return { projectId: design.projectId, designId: design.id, versionId: version.id, briefId: null };
  },

  async build(env, input) {
    const db = env.ctx.db;
    const { version, design } = loadTarget(env, input.versionId);
    const facts = requireProject(db, env.subject, design.projectId, "ai.use");
    const project = db.select().from(projects).where(eq(projects.id, design.projectId)).get()!;
    const alternative = db.select().from(alternatives).where(eq(alternatives.id, version.alternativeId)).get();
    const state = parseState(version);

    const assetRows = loadAssetRows(db, [state.base.assetId, design.baseAssetId, ...state.accessories.map((a) => a.assetId)]);
    const baseAsset = assetRows.get(state.base.assetId) ?? assetRows.get(design.baseAssetId) ?? null;
    const manifestParts = baseAsset?.manifest.parts ?? [];
    const partNames = new Map(manifestParts.map((p) => [p.id, p.name || p.id]));

    const catalog = await loadLibraryCatalog();
    const fabrics = fabricIndex(catalog);
    const names: NameLookup = {
      part: (id) => partNames.get(id) ?? id,
      fabric: (id) => fabrics.get(id),
      accessory: (id) => {
        const placement = state.accessories.find((a) => a.id === id);
        const row = placement ? assetRows.get(placement.assetId) : undefined;
        return row?.names?.[env.locale] || row?.name || id;
      },
      locale: env.locale,
    };

    let brief: Record<string, unknown> | null = null;
    let briefCriteria: { id: string; name: string; description: string; weight: number }[] = [];
    let briefRef: { id: string; title: string; house: string } | null = null;
    if (project.briefId) {
      const b = db.select().from(briefs).where(eq(briefs.id, project.briefId)).get();
      if (b) {
        const house = db.select({ name: brands.name }).from(brands).where(eq(brands.id, b.brandId)).get()?.name ?? "";
        briefRef = { id: b.id, title: b.title, house };
      }
      // The person may leave the brief out (a general creative review); the composer still offers it back.
      if (b && input.withBrief !== false) {
        const house = briefRef!.house;
        briefCriteria = b.evaluationCriteria.map((c) => ({ id: c.id, name: c.name, description: clip(c.description, 300), weight: c.weight }));
        brief = {
          title: b.title,
          house,
          summary: clip(b.summary, 1200),
          creativeDirection: clip(b.creativeDirection, 1500),
          targetAudience: clip(b.targetAudience, 600),
          identity: b.identity,
          requirements: b.requirements.map((r) => clip(r, 300)),
          deliverables: b.deliverables.map((d) => clip(d, 300)),
        };
      }
    }

    const parent = version.parentId
      ? db.select({ state: versions.state, number: versions.number }).from(versions).where(eq(versions.id, version.parentId)).get()
      : undefined;
    const changes = parent ? humanizeChanges(diffStates(parseState(parent), state), names) : [];

    const openNotes = db
      .select()
      .from(notes)
      .where(and(eq(notes.designId, design.id), isNull(notes.resolvedAt), isNull(notes.parentId)))
      .orderBy(desc(notes.createdAt))
      .limit(20)
      .all()
      .map((n) => ({ number: n.number, kind: n.kind, partId: n.anchor?.partId ?? null, body: clip(n.body, 400) }));

    const reviewRows = db.select().from(reviews).where(eq(reviews.designId, design.id)).orderBy(desc(reviews.createdAt)).limit(6).all();
    const decisionRows = reviewRows.length
      ? db.select().from(reviewDecisions).where(inArray(reviewDecisions.reviewId, reviewRows.map((r) => r.id))).all()
      : [];
    const reviewedNumbers = new Map(
      reviewRows.length
        ? db
            .select({ id: versions.id, number: versions.number })
            .from(versions)
            .where(inArray(versions.id, reviewRows.map((r) => r.versionId)))
            .all()
            .map((v) => [v.id, v.number])
        : [],
    );
    const previousDecisions = decisionRows
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 6)
      .map((d) => {
        const review = reviewRows.find((r) => r.id === d.reviewId)!;
        const criteriaNames = new Map(review.criteria.map((c) => [c.id, c.name]));
        return {
          version: reviewedNumbers.get(review.versionId) ?? null,
          decision: d.decision,
          by: d.reviewerRole,
          summary: clip(d.summary, 400),
          scores: d.criteriaScores.map((s) => ({ criterion: criteriaNames.get(s.criterionId) ?? s.criterionId, score: s.score })),
        };
      });

    // Other pieces of the project (their current line), for collection consistency.
    const others = db
      .select()
      .from(designs)
      .where(and(eq(designs.projectId, design.projectId), ne(designs.id, design.id)))
      .limit(5)
      .all();
    const heads = others.length
      ? db
          .select({ designId: alternatives.designId, head: alternatives.headVersionId })
          .from(alternatives)
          .where(and(inArray(alternatives.designId, others.map((d) => d.id)), eq(alternatives.kind, "main")))
          .all()
      : [];
    const headIds = heads.map((h) => h.head).filter((x): x is string => !!x);
    const headStates = new Map(
      headIds.length
        ? db.select({ id: versions.id, state: versions.state }).from(versions).where(inArray(versions.id, headIds)).all().map((v) => [v.id, parseState(v)])
        : [],
    );
    const otherAssets = loadAssetRows(db, [...headStates.values()].map((s) => s.base.assetId));
    const otherPieces = others.map((d) => {
      const head = heads.find((h) => h.designId === d.id)?.head;
      const s = head ? headStates.get(head) : undefined;
      const parts = s ? (otherAssets.get(s.base.assetId)?.manifest.parts ?? []) : [];
      return {
        title: d.title,
        category: d.category,
        look: s
          ? parts.slice(0, 8).map((p) => {
              const o = s.parts[p.id] ?? {};
              const f = o.material ? fabrics.get(o.material) : undefined;
              return { part: p.name || p.id, fabric: f ? fabricName(f, env.locale) : (o.material ?? null), color: o.color ?? p.baseColor };
            })
          : [],
      };
    });

    const previewRows = db
      .select({ view: versionPreviews.view, blobHash: versionPreviews.blobHash, width: versionPreviews.width, height: versionPreviews.height })
      .from(versionPreviews)
      .innerJoin(blobs, eq(blobs.hash, versionPreviews.blobHash))
      .where(eq(versionPreviews.versionId, version.id))
      .all()
      .sort((a, b) => VIEW_ORDER.indexOf(a.view) - VIEW_ORDER.indexOf(b.view))
      .slice(0, MAX_VIEWS);
    // A text-only review sends no images; the rendered views stay listed so the composer can offer them back.
    const views: AiContextImage[] =
      input.withViews === false ? [] : previewRows.map((p) => ({ ...p, source: "version_preview" as const }));

    const authorCredit = version.credits.find((c) => c.userId === version.authorId);
    const focusPart =
      input.focusPartId && partNames.has(input.focusPartId) ? { id: input.focusPartId, name: partNames.get(input.focusPartId)! } : null;

    const context: Record<string, unknown> = {
      focusQuestion: input.focus || null,
      focusPart,
      requester: { roles: facts.memberRoles ?? [] },
      project: { title: project.title, description: clip(project.description, 600) },
      brief,
      criteria: {
        standard: [...CREATIVE_CRITERIA],
        brief: briefCriteria,
      },
      piece: {
        title: design.title,
        category: design.category,
        baseGarment: baseAsset?.names?.[env.locale] || baseAsset?.name || state.base.assetId,
      },
      version: {
        id: version.id,
        number: version.number,
        note: clip(version.note, 600),
        origin: version.origin,
        authorRole: authorCredit?.role ?? null,
        alternative: alternative ? { name: alternative.name, kind: alternative.kind } : null,
        previousVersion: parent?.number ?? null,
      },
      parts: manifestParts.map((p) => ({
        id: p.id,
        name: p.name || p.id,
        authoredColor: p.baseColor,
        textured: p.textures.includes("baseColor"),
        look: describeOverride(state.parts[p.id], names),
      })),
      partsAvailable: manifestParts.length > 0,
      accessories: state.accessories.map((a) => ({ id: a.id, name: names.accessory(a.id), visible: a.visible })),
      presentation: {
        environment: state.presentation.environment,
        exposure: state.presentation.exposure,
        background: state.presentation.background,
        dressForm: state.presentation.mannequin,
        // Whether the library dress form fits this garment, as the 3D engine reports it (null = not known).
        dressFormFits: input.mannequinFits ?? null,
      },
      changesFromPrevious: changes,
      fabricLibrary: catalog
        ? catalog.materials.map((m) => ({
            id: m.id,
            name: fabricName(m, env.locale),
            category: m.category,
            defaultColor: m.defaults.color,
            tintable: m.tintable,
          }))
        : [],
      fabricLibraryAvailable: !!catalog,
      openNotes,
      previousDecisions,
      otherPieces,
      renderedViews: views.map((v) => v.view),
      // Never sent to the model (stripped in prompt()); kept for the context chips and the visual suggestions.
      refs: {
        brief: brief ? briefRef : null,
        briefAvailable: briefRef,
        availableViews: previewRows.map((p) => ({ view: p.view, blobHash: p.blobHash })),
        looks: Object.fromEntries(manifestParts.map((p) => [p.id, { override: state.parts[p.id] ?? null, authoredColor: p.baseColor }])),
        fabricInfo: catalog
          ? Object.fromEntries(catalog.materials.map((m) => [m.id, { thumbnail: m.thumbnail, color: m.defaults.color, tintable: m.tintable }]))
          : {},
      },
    };

    const internal: Internal = {
      baseState: state,
      projectId: design.projectId,
      designId: design.id,
      versionId: version.id,
      partIds: manifestParts.map((p) => p.id),
      fabricIds: catalog ? catalog.materials.map((m) => m.id) : [],
      accessoryIds: state.accessories.map((a) => a.id),
      criterionIds: [...CREATIVE_CRITERIA, ...briefCriteria.map((c) => c.id)],
      dressFormFits: input.mannequinFits ?? null,
    };

    return {
      context,
      views,
      internal,
      stats: {
        parts: manifestParts.length,
        changes: changes.length,
        fabrics: catalog?.materials.length ?? 0,
        notes: openNotes.length,
        decisions: previousDecisions.length,
        pieces: otherPieces.length,
        criteria: CREATIVE_CRITERIA.length + briefCriteria.length,
      },
    };
  },

  async images(env, views) {
    const out: CodexImage[] = [];
    for (const v of views) {
      // Transparent v2 previews are flattened onto neutral grey for the model (stored previews stay as they are).
      const { data, ext } = await imageForModel(await env.ctx.blobs.read(v.blobHash));
      out.push({ fileName: `${v.view}.${ext}`, data });
    }
    return out;
  },

  prompt(built, input, locale) {
    const { refs: _refs, ...context } = built.context;
    void _refs;
    return buildCreativeReviewPrompt({
      context,
      views: built.views.filter(isRenderedView).map((v) => v.view),
      focusQuestion: input.focus || null,
      locale,
    });
  },

  validate(output, built) {
    const internal = built.internal as Internal;
    const result = validateCreativeReview(output, {
      partIds: new Set(internal.partIds),
      fabricIds: new Set(internal.fabricIds),
      accessoryIds: new Set(internal.accessoryIds),
      criterionIds: new Set(internal.criterionIds),
      baseState: internal.baseState,
      dressFormFits: internal.dressFormFits ?? null,
    });
    return { output: result.output, dropped: result.dropped, extra: result.proposals };
  },

  persist(env, runId, built, validated, at) {
    const internal = built.internal as Internal;
    const proposals = (validated.extra ?? []) as ValidatedProposal[];
    proposals.forEach(({ proposal, changedPartIds }, order) => {
      env.ctx.db
        .insert(aiProposals)
        .values({
          id: newId("aip"),
          runId,
          key: proposal.id,
          order,
          projectId: internal.projectId,
          designId: internal.designId,
          baseVersionId: internal.versionId,
          title: proposal.title,
          rationale: proposal.rationale,
          expectedEffect: proposal.expectedEffect,
          patch: proposal.patch,
          changedPartIds,
          createdAt: at,
          updatedAt: at,
        })
        .run();
    });
  },

  summarize(context, views) {
    const c = context as {
      piece: { title: string; category: string };
      version: { id: string; number: number };
      refs?: {
        brief: { id: string; title: string; house: string } | null;
        briefAvailable?: { id: string; title: string; house: string } | null;
        availableViews?: { view: StandardView; blobHash: string }[];
        looks?: Record<string, { override: PartOverride | null; authoredColor: string | null }>;
        fabricInfo?: Record<string, { thumbnail: string; color: string; tintable: boolean }>;
      };
      criteria: { standard: string[]; brief: unknown[] };
      changesFromPrevious: unknown[];
      openNotes: unknown[];
      previousDecisions: unknown[];
      otherPieces: unknown[];
      focusQuestion: string | null;
      focusPart: { id: string; name: string } | null;
      parts: { id: string; name: string }[];
      fabricLibrary: { id: string; name: string }[];
      accessories: { id: string; name: string }[];
    };
    return {
      kind: "creative_review",
      piece: c.piece,
      version: { id: c.version.id, number: c.version.number },
      brief: c.refs?.brief ?? null,
      criteria: { standard: c.criteria.standard.length, brief: c.criteria.brief.length },
      parts: c.parts.length,
      changes: c.changesFromPrevious.length,
      fabrics: c.fabricLibrary.length,
      notes: c.openNotes.length,
      decisions: c.previousDecisions.length,
      otherPieces: c.otherPieces.length,
      views: views.filter(isRenderedView).map((v) => ({ view: v.view, url: blobUrl(v.blobHash) })),
      focus: c.focusQuestion,
      focusPart: c.focusPart,
      partNames: Object.fromEntries(c.parts.map((p) => [p.id, p.name])),
      fabricNames: Object.fromEntries(c.fabricLibrary.map((f) => [f.id, f.name])),
      accessoryNames: Object.fromEntries((c.accessories ?? []).map((a) => [a.id, a.name])),
      briefAvailable: c.refs?.briefAvailable ?? c.refs?.brief ?? null,
      availableViews: (c.refs?.availableViews ?? []).map((v) => ({ view: v.view, url: blobUrl(v.blobHash) })),
      looks: c.refs?.looks ?? {},
      fabricInfo: c.refs?.fabricInfo ?? {},
    };
  },
};
