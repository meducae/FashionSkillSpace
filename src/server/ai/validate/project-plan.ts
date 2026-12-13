/**
 * Validation for Project Architect output: unique keys, tasks attached to existing milestones, dependency
 * hygiene (unknown/self/duplicate removed, cycles broken deterministically), one entry per role, and
 * evaluation weights normalised to exactly 100. Every change is reported. OWNER: atelier-ai.
 */
import type { ProjectPlan } from "@/contracts/ai";
import { cleanDependencies, normaliseWeights, weightsSum } from "@/features/ai/logic/plan";
import { AiError } from "../errors";
import type { Dropped } from "../structured";

function uniqueBy<T>(items: readonly T[], key: (t: T) => string, path: string, dropped: Dropped[]): T[] {
  const seen = new Set<string>();
  return items.filter((item, i) => {
    const k = key(item);
    if (seen.has(k)) {
      dropped.push({ path: `${path}[${i}]`, reason: `duplicate:${k}` });
      return false;
    }
    seen.add(k);
    return true;
  });
}

export function validateProjectPlan(plan: ProjectPlan): { output: ProjectPlan; dropped: Dropped[] } {
  const dropped: Dropped[] = [];

  const roles = uniqueBy(plan.roles, (r) => r.role, "roles", dropped);
  const milestones = uniqueBy(plan.milestones, (m) => m.key, "milestones", dropped);
  const milestoneKeys = new Set(milestones.map((m) => m.key));

  const uniqueTasks = uniqueBy(plan.tasks, (t) => t.key, "tasks", dropped);
  const attached = uniqueTasks.filter((task) => {
    if (milestoneKeys.has(task.milestoneKey)) return true;
    dropped.push({ path: `tasks[${plan.tasks.indexOf(task)}]`, reason: `unknown_milestone:${task.milestoneKey}` });
    return false;
  });
  const { tasks, issues } = cleanDependencies(attached);
  for (const issue of issues) {
    const index = plan.tasks.findIndex((t) => t.key === issue.task);
    dropped.push({
      path: `tasks[${index}].dependsOn`,
      reason: `${issue.kind === "cycle" ? "dependency_cycle" : issue.kind === "unknown" ? "unknown_dependency" : `dependency_${issue.kind}`}:${issue.task}→${issue.dependency}`,
    });
  }

  const criteria = uniqueBy(plan.evaluationCriteria, (c) => c.key, "evaluationCriteria", dropped);
  const sum = weightsSum(criteria.map((c) => c.weight));
  const weights = normaliseWeights(criteria.map((c) => c.weight));
  const changed = criteria.some((c, i) => c.weight !== weights[i]);
  if (changed) dropped.push({ path: "evaluationCriteria", reason: `weights_normalised:${sum}` });

  if (tasks.length === 0 || milestones.length === 0 || roles.length === 0) {
    throw new AiError("schema_invalid", "The plan had no usable roles, milestones or tasks.");
  }

  return {
    output: {
      ...plan,
      roles,
      milestones,
      tasks,
      evaluationCriteria: criteria.map((c, i) => ({ ...c, weight: weights[i] })),
    },
    dropped,
  };
}
