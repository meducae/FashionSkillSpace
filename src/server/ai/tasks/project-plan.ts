/**
 * AI Project Architect (`project_plan`): brief → editable structured plan. Nothing is created from the plan
 * until a person at the house edits and approves it (platform publish). OWNER: atelier-ai.
 */
import { eq } from "drizzle-orm";
import { projectPlanSchema, type ProjectPlan } from "@/contracts/ai";
import { canViewBrief, requireHouse } from "@/server/authz";
import { brands, briefs } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import type { ProjectPlanRequest } from "@/features/ai/api-types";
import { buildProjectPlanPrompt } from "../prompts/project-plan";
import { aiRuns } from "../schema";
import { validateProjectPlan } from "../validate/project-plan";
import type { TaskDefinition, TaskEnv } from "./types";

const DAY = 86_400_000;
const clip = (text: string | null | undefined, max: number) =>
  !text ? "" : text.length > max ? `${text.slice(0, max - 1)}…` : text;

export function loadBriefForHouse(env: TaskEnv, briefId: string, capability: "brief.manage" | "talent.search") {
  const brief = env.ctx.db.select().from(briefs).where(eq(briefs.id, briefId)).get();
  if (!brief || !canViewBrief(env.subject, brief)) throw new AppError("not_found", "brief not found");
  requireHouse(env.subject, brief.brandId, capability);
  const house = env.ctx.db.select({ name: brands.name }).from(brands).where(eq(brands.id, brief.brandId)).get()?.name ?? "";
  return { brief, house };
}

export function daysToDeadline(opensAt: string, deadline: string, now: Date): number | null {
  const start = Math.max(Date.parse(opensAt) || now.getTime(), now.getTime());
  const end = Date.parse(deadline);
  if (!Number.isFinite(end) || end <= start) return null;
  return Math.ceil((end - start) / DAY);
}

interface Internal {
  previousPlan: ProjectPlan | null;
}

export const projectPlanTask: TaskDefinition<ProjectPlanRequest, ProjectPlan> = {
  kind: "project_plan",
  outputSchema: projectPlanSchema,
  salvage: { roles: true, milestones: true, tasks: true, evaluationCriteria: true, deliverables: true, risks: true, questionsForBrand: true },

  scope(env, input) {
    const { brief } = loadBriefForHouse(env, input.briefId, "brief.manage");
    if (input.previousRunId) {
      const prev = env.ctx.db.select().from(aiRuns).where(eq(aiRuns.id, input.previousRunId)).get();
      if (!prev || prev.kind !== "project_plan" || prev.briefId !== brief.id) {
        throw new AppError("invalid_input", "previousRunId is not a plan for this brief");
      }
    }
    return { projectId: null, designId: null, versionId: null, briefId: brief.id };
  },

  async build(env, input) {
    const { brief: b, house } = loadBriefForHouse(env, input.briefId, "brief.manage");
    let previousPlan: ProjectPlan | null = null;
    if (input.previousRunId) {
      const prev = env.ctx.db.select().from(aiRuns).where(eq(aiRuns.id, input.previousRunId)).get();
      const parsed = projectPlanSchema.safeParse(prev?.output);
      if (parsed.success) previousPlan = parsed.data;
    }
    const days = daysToDeadline(b.opensAt, b.submissionDeadline, env.ctx.now());
    const brief = {
      title: b.title,
      house,
      status: b.status,
      summary: clip(b.summary, 1500),
      creativeDirection: clip(b.creativeDirection, 2000),
      targetAudience: clip(b.targetAudience, 800),
      identity: b.identity,
      requirements: b.requirements.map((r) => clip(r, 300)),
      deliverables: b.deliverables.map((d) => clip(d, 300)),
      timeline: {
        opensAt: b.opensAt.slice(0, 10),
        submissionDeadline: b.submissionDeadline.slice(0, 10),
        reviewDate: b.reviewDate?.slice(0, 10) ?? null,
      },
      requiredRoles: b.requiredRoles,
      evaluationCriteria: b.evaluationCriteria.map((c) => ({ id: c.id, name: c.name, description: clip(c.description, 300), weight: c.weight })),
      compensation: b.compensation,
      ipTerms: clip(b.ipTerms, 600),
    };
    return {
      context: {
        brief,
        daysToDeadline: days,
        instructions: input.instructions || null,
        revisionOf: input.previousRunId ?? null,
        refs: { brief: { id: b.id, title: b.title, house, status: b.status } },
      },
      views: [],
      internal: { previousPlan } satisfies Internal,
      stats: {
        criteria: b.evaluationCriteria.length,
        roles: b.requiredRoles.length,
        requirements: b.requirements.length,
        revision: previousPlan ? 1 : 0,
      },
    };
  },

  prompt(built, input, locale) {
    const c = built.context as { brief: Record<string, unknown>; daysToDeadline: number | null };
    return buildProjectPlanPrompt({
      brief: c.brief,
      daysToDeadline: c.daysToDeadline,
      instructions: input.instructions || null,
      previousPlan: (built.internal as Internal).previousPlan,
      locale,
    });
  },

  validate(output) {
    return validateProjectPlan(output);
  },

  summarize(context) {
    const c = context as {
      refs: { brief: { id: string; title: string; house: string; status: string } };
      brief: { evaluationCriteria: unknown[]; requiredRoles: unknown[] };
      daysToDeadline: number | null;
      instructions: string | null;
      revisionOf: string | null;
    };
    return {
      kind: "project_plan",
      brief: c.refs.brief,
      criteria: c.brief.evaluationCriteria.length,
      requiredRoles: c.brief.requiredRoles.length,
      daysToDeadline: c.daysToDeadline,
      instructions: c.instructions,
      revisionOf: c.revisionOf,
    };
  },
};
