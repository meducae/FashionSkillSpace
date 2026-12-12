/**
 * Brief check (`brief_check`, D-017): before a team submits to a brief, compare its submission package (the line
 * head of every piece, or the versions the team picked) with each requirement, deliverable and criterion of the
 * brief. Advisory only: it never blocks a submission and never creates evidence. OWNER: atelier-ai.
 */
import { and, eq, inArray } from "drizzle-orm";
import { briefCheckSchema, type BriefCheck } from "@/contracts/ai";
import { requireProject } from "@/server/authz";
import { alternatives, brands, briefs, designs, projects, submissions, versionPreviews, versions } from "@/server/db/schema";
import { approvedVersionIds, loadAssetRows, parseState } from "@/server/dto/versions";
import { AppError } from "@/server/errors";
import type { BriefCheckRequest } from "@/features/ai/api-types";
import { fabricIndex, fabricName, loadLibraryCatalog } from "../catalog";
import { buildBriefCheckPrompt } from "../prompts/brief-check";
import { validateBriefCheck, type BriefItemKind } from "../validate/brief-check";
import type { TaskDefinition, TaskEnv } from "./types";

const MAX_PACKAGE = 12;
const clip = (text: string | null | undefined, max: number) => (!text ? "" : text.length > max ? `${text.slice(0, max - 1)}…` : text);

interface Internal {
  items: Array<[string, BriefItemKind]>;
  versionIds: string[];
}

function loadTarget(env: TaskEnv, input: BriefCheckRequest) {
  const db = env.ctx.db;
  const project = db.select().from(projects).where(eq(projects.id, input.projectId)).get();
  if (!project) throw new AppError("not_found", "project not found");
  requireProject(db, env.subject, project.id, "ai.use");
  if (!project.briefId) throw new AppError("invalid_input", "this project does not answer a brief");
  const projectDesigns = db.select().from(designs).where(eq(designs.projectId, project.id)).all();
  let packageIds: string[];
  if (input.versionIds?.length) {
    const rows = db.select({ id: versions.id, designId: versions.designId }).from(versions).where(inArray(versions.id, input.versionIds)).all();
    const own = new Set(projectDesigns.map((d) => d.id));
    if (rows.length !== new Set(input.versionIds).size || rows.some((r) => !own.has(r.designId))) {
      throw new AppError("invalid_input", "versionIds must be versions of this project");
    }
    packageIds = [...new Set(input.versionIds)];
  } else {
    const heads = projectDesigns.length
      ? db
          .select({ head: alternatives.headVersionId })
          .from(alternatives)
          .where(and(inArray(alternatives.designId, projectDesigns.map((d) => d.id)), eq(alternatives.kind, "main")))
          .all()
      : [];
    packageIds = heads.map((h) => h.head).filter((x): x is string => !!x);
  }
  if (packageIds.length === 0) throw new AppError("invalid_input", "the project has no saved versions to check");
  return { project, briefId: project.briefId, designs: projectDesigns, packageIds: packageIds.slice(0, MAX_PACKAGE) };
}

export const briefCheckTask: TaskDefinition<BriefCheckRequest, BriefCheck> = {
  kind: "brief_check",
  outputSchema: briefCheckSchema,
  salvage: { items: true, missing: true },

  scope(env, input) {
    const { project, briefId } = loadTarget(env, input);
    return { projectId: project.id, designId: null, versionId: null, briefId };
  },

  async build(env, input) {
    const db = env.ctx.db;
    const { project, briefId, designs: projectDesigns, packageIds } = loadTarget(env, input);
    const b = db.select().from(briefs).where(eq(briefs.id, briefId)).get();
    if (!b) throw new AppError("not_found", "brief not found");
    const house = db.select({ name: brands.name }).from(brands).where(eq(brands.id, b.brandId)).get()?.name ?? "";

    const checklist = [
      ...b.requirements.map((text, i) => ({ id: `r${i + 1}`, kind: "requirement" as const, text: clip(text, 400) })),
      ...b.deliverables.map((text, i) => ({ id: `d${i + 1}`, kind: "deliverable" as const, text: clip(text, 400) })),
      ...b.evaluationCriteria.map((c) => ({ id: c.id, kind: "criterion" as const, text: clip(`${c.name}: ${c.description}`, 400) })),
    ];

    const rows = db.select().from(versions).where(inArray(versions.id, packageIds)).all();
    const approved = approvedVersionIds(db, packageIds);
    const previews = db.select().from(versionPreviews).where(inArray(versionPreviews.versionId, packageIds)).all();
    const designById = new Map(projectDesigns.map((d) => [d.id, d]));
    const states = new Map(rows.map((r) => [r.id, parseState(r)]));
    const assetRows = loadAssetRows(db, [...states.values()].map((s) => s.base.assetId));
    const fabrics = fabricIndex(await loadLibraryCatalog());
    const submission = db.select().from(submissions).where(and(eq(submissions.briefId, b.id), eq(submissions.projectId, project.id))).get();

    const pkg = packageIds
      .map((id) => rows.find((r) => r.id === id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r) => {
        const state = states.get(r.id)!;
        const parts = assetRows.get(state.base.assetId)?.manifest.parts ?? [];
        const design = designById.get(r.designId);
        return {
          id: r.id,
          piece: design ? { title: design.title, category: design.category } : null,
          version: r.number,
          note: clip(r.note, 400),
          origin: r.origin,
          approved: approved.has(r.id),
          credits: r.credits.map((c) => ({ role: c.role, contribution: clip(c.contribution, 160) })),
          renderedViews: previews.filter((p) => p.versionId === r.id).map((p) => p.view),
          look: parts.map((p) => {
            const o = state.parts[p.id] ?? {};
            const f = o.material ? fabrics.get(o.material) : undefined;
            return { part: p.name || p.id, fabric: f ? fabricName(f, env.locale) : (o.material ?? null), color: o.color ?? p.baseColor, visible: o.visible ?? true };
          }),
          accessories: state.accessories.filter((a) => a.visible).length,
          presentation: { environment: state.presentation.environment, dressForm: state.presentation.mannequin },
        };
      });

    const versionLabels = Object.fromEntries(pkg.map((v) => [v.id, v.piece ? `V${v.version} · ${v.piece.title}` : `V${v.version}`]));
    return {
      context: {
        brief: {
          title: b.title,
          house,
          creativeDirection: clip(b.creativeDirection, 1200),
          targetAudience: clip(b.targetAudience, 500),
          identity: b.identity,
          deadline: b.submissionDeadline.slice(0, 10),
        },
        checklist,
        package: pkg,
        // The statement as the team is typing it beats the saved one.
        submissionStatement: input.statement ? clip(input.statement, 800) : submission ? clip(submission.statement, 800) : null,
        refs: { brief: { id: b.id, title: b.title, house }, versionLabels },
      },
      views: [],
      internal: { items: checklist.map((c) => [c.id, c.kind]), versionIds: pkg.map((v) => v.id) } satisfies Internal,
      stats: { versions: pkg.length, items: checklist.length },
    };
  },

  prompt(built, _input, locale) {
    const { refs: _refs, ...context } = built.context;
    void _refs;
    return buildBriefCheckPrompt({ context, locale });
  },

  validate(output, built) {
    const internal = built.internal as Internal;
    return validateBriefCheck(output, { items: new Map(internal.items), versionIds: new Set(internal.versionIds) });
  },

  summarize(context) {
    const c = context as {
      refs: { brief: { id: string; title: string; house: string }; versionLabels: Record<string, string> };
      checklist: { id: string; kind: BriefItemKind; text: string }[];
      package: unknown[];
    };
    return {
      kind: "brief_check",
      brief: c.refs.brief,
      versions: c.package.length,
      items: c.checklist.length,
      checklist: c.checklist,
      versionLabels: c.refs.versionLabels,
    };
  },
};
