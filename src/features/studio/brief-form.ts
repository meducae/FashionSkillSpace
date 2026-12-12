/**
 * The brief writer's form model, its mapping to the platform's draft input (src/contracts/api.ts briefDraftInput),
 * and the hand-written project plan used to publish without the AI Project Architect (lead decision: compose the plan
 * from the brand's own fields, label it hand-written, aiPlanRunId null, approved by the publisher).
 */
import { projectPlanSchema, type ProjectPlan } from "@/contracts/ai";
import type { BriefDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";

export type CompensationKind = "paid" | "internship" | "production" | "recognition";
export type PortfolioPolicy = "allowed" | "after_decision" | "not_allowed";

export interface BriefForm {
  brandId: string;
  title: string;
  summary: string;
  creativeDirection: string;
  targetAudience: string;
  palette: string[];
  /** Fashion names for the palette ("Brick terracotta"), parallel to `palette`. */
  paletteNames: string[];
  values: string;
  voice: string;
  references: string;
  requirements: string;
  deliverables: string;
  opensAt: string; // yyyy-mm-dd
  deadline: string;
  reviewDate: string;
  /** Empty until the house chooses: there is deliberately no default (an unpaid default nudges toward unpaid work). */
  compensationKind: CompensationKind | "";
  compensationDetail: string;
  ipTerms: string;
  portfolioPolicy: PortfolioPolicy;
  roles: { role: ProjectRole; count: number }[];
  criteria: { id: string; name: string; description: string; weight: number }[];
}

export const lines = (text: string, max = 20) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, max);

const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "");

/** Noon in Tashkent, so a date never shifts across midnight when rendered in another zone. */
export const toIso = (d: string) => (d ? new Date(`${d}T12:00:00+05:00`).toISOString() : undefined);

export function emptyForm(brandId: string): BriefForm {
  return {
    brandId,
    title: "",
    summary: "",
    creativeDirection: "",
    targetAudience: "",
    palette: [],
    paletteNames: [],
    values: "",
    voice: "",
    references: "",
    requirements: "",
    deliverables: "",
    opensAt: "",
    deadline: "",
    reviewDate: "",
    compensationKind: "",
    compensationDetail: "",
    ipTerms: "",
    portfolioPolicy: "after_decision",
    roles: [],
    criteria: [],
  };
}

export function formFromBrief(b: BriefDTO): BriefForm {
  return {
    brandId: b.brand.id,
    title: b.title,
    summary: b.summary,
    creativeDirection: b.creativeDirection,
    targetAudience: b.targetAudience,
    palette: b.identity.palette,
    paletteNames: b.identity.palette.map((_, i) => b.identity.paletteNames?.[i] ?? ""),
    values: b.identity.values.join("\n"),
    voice: b.identity.voice,
    references: b.identity.references.join("\n"),
    requirements: b.requirements.join("\n"),
    deliverables: b.deliverables.join("\n"),
    opensAt: day(b.timeline.opensAt),
    deadline: day(b.timeline.submissionDeadline),
    reviewDate: day(b.timeline.reviewDate),
    compensationKind: b.compensation.kind,
    compensationDetail: b.compensation.detail,
    ipTerms: b.ipTerms,
    portfolioPolicy: b.portfolioPolicy ?? "after_decision",
    roles: b.requiredRoles.map((r) => ({ role: r.role, count: r.count })),
    criteria: b.evaluationCriteria.map((c) => ({ id: c.id, name: c.name, description: c.description, weight: c.weight })),
  };
}

/** Body for POST /api/briefs (create, includes brandId) or PATCH /api/briefs/:id (update, without brandId). */
export function toDraftInput(f: BriefForm, mode: "create" | "update") {
  const body = {
    title: f.title.trim(),
    summary: f.summary.trim(),
    creativeDirection: f.creativeDirection.trim(),
    targetAudience: f.targetAudience.trim(),
    identity: {
      palette: f.palette.slice(0, 12),
      paletteNames: f.palette.slice(0, 12).map((_, i) => (f.paletteNames[i] ?? "").trim().slice(0, 60)),
      values: lines(f.values, 10),
      voice: f.voice.trim(),
      references: lines(f.references, 12),
    },
    requirements: lines(f.requirements, 20),
    deliverables: lines(f.deliverables, 16),
    opensAt: toIso(f.opensAt),
    submissionDeadline: toIso(f.deadline),
    reviewDate: f.reviewDate ? toIso(f.reviewDate) : null,
    requiredRoles: f.roles.map((r) => ({ role: r.role, count: Math.min(6, Math.max(1, Math.round(r.count))) })),
    evaluationCriteria: f.criteria
      .filter((c) => c.name.trim())
      .map((c) => ({ id: c.id, name: c.name.trim(), description: c.description.trim(), weight: Math.max(0, Math.min(100, c.weight)) })),
    ...(f.compensationKind ? { compensation: { kind: f.compensationKind, detail: f.compensationDetail.trim() } } : {}),
    ipTerms: f.ipTerms.trim(),
    portfolioPolicy: f.portfolioPolicy,
  };
  return mode === "create" ? { brandId: f.brandId, ...body } : body;
}

export interface PlanLabels {
  responsibility: (role: ProjectRole) => string;
  milestone: string;
  taskDeliver: (deliverable: string) => string;
  taskRole: (role: ProjectRole) => string;
}

export function daysBetween(fromDay: string, toDay: string): number {
  const from = new Date(`${fromDay}T00:00:00Z`).getTime();
  const to = new Date(`${toDay}T00:00:00Z`).getTime();
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return Math.max(0, Math.min(365, Math.round((to - from) / 86_400_000)));
}

/** True when the hand-written path has what a plan needs: a role, a criterion and a deadline. */
export function canComposePlan(f: BriefForm): boolean {
  return (
    f.title.trim().length > 0 &&
    f.roles.length > 0 &&
    f.criteria.some((c) => c.name.trim()) &&
    !!f.deadline &&
    f.compensationKind !== ""
  );
}

/**
 * A plan made only of what the brand wrote: its roles, criteria and deliverables, one milestone at the deadline,
 * and one task per deliverable (or per role when no deliverable is listed). Nothing is invented.
 */
export function composeHandWrittenPlan(f: BriefForm, labels: PlanLabels, today: string): ProjectPlan | null {
  if (!canComposePlan(f)) return null;
  const deliverables = lines(f.deliverables, 12);
  const roles = f.roles.map((r) => ({
    role: r.role,
    count: Math.min(6, Math.max(1, Math.round(r.count))),
    responsibility: labels.responsibility(r.role).slice(0, 400),
    why: "",
  }));
  const tasks =
    deliverables.length > 0
      ? deliverables.map((d, i) => ({
          key: `deliver-${i + 1}`,
          title: labels.taskDeliver(d).slice(0, 140),
          description: d.slice(0, 600),
          role: roles[i % roles.length]!.role,
          milestoneKey: "submission",
          dependsOn: [],
        }))
      : roles.map((r) => ({
          key: `role-${r.role}`,
          title: labels.taskRole(r.role).slice(0, 140),
          description: "",
          role: r.role,
          milestoneKey: "submission",
          dependsOn: [],
        }));
  const plan: ProjectPlan = {
    title: f.title.trim().slice(0, 140),
    summary: f.summary.trim().slice(0, 1200),
    roles,
    milestones: [
      {
        key: "submission",
        title: labels.milestone.slice(0, 140),
        dueInDays: daysBetween(f.opensAt || today, f.deadline),
        deliverables: deliverables.slice(0, 8),
      },
    ],
    tasks: tasks.slice(0, 40),
    evaluationCriteria: f.criteria
      .filter((c) => c.name.trim())
      .slice(0, 8)
      .map((c) => ({ key: c.id, name: c.name.trim().slice(0, 120), description: c.description.trim().slice(0, 400), weight: c.weight })),
    deliverables,
    risks: [],
    questionsForBrand: [],
  };
  const parsed = projectPlanSchema.safeParse(plan);
  return parsed.success ? parsed.data : null;
}
