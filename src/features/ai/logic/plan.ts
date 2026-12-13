/**
 * Pure, isomorphic plan logic shared by the server validator (AI output) and the plan editor (human edits):
 * dependency hygiene, cycle breaking, ordering and criteria-weight normalisation. OWNER: atelier-ai.
 */

export interface PlanTaskLike {
  key: string;
  dependsOn: string[];
}

export interface DependencyIssue {
  task: string;
  dependency: string;
  kind: "unknown" | "self" | "cycle" | "duplicate";
}

/**
 * Remove unknown, self and duplicate dependencies, then break cycles. Every cycle contains at least one
 * "forward" dependency (on a task listed later); walking tasks in list order we remove each forward
 * dependency that closes a cycle, so the listed order — how people write plans — wins. Deterministic.
 * Returns new task objects; inputs are not mutated.
 */
export function cleanDependencies<T extends PlanTaskLike>(tasks: readonly T[]): { tasks: T[]; issues: DependencyIssue[] } {
  const keys = new Set(tasks.map((t) => t.key));
  const issues: DependencyIssue[] = [];
  const cleaned = tasks.map((task) => {
    const seen = new Set<string>();
    const deps: string[] = [];
    for (const dep of task.dependsOn) {
      if (dep === task.key) issues.push({ task: task.key, dependency: dep, kind: "self" });
      else if (!keys.has(dep)) issues.push({ task: task.key, dependency: dep, kind: "unknown" });
      else if (seen.has(dep)) issues.push({ task: task.key, dependency: dep, kind: "duplicate" });
      else {
        seen.add(dep);
        deps.push(dep);
      }
    }
    return { ...task, dependsOn: deps };
  });

  const byKey = new Map(cleaned.map((t) => [t.key, t]));
  const order = new Map(cleaned.map((t, i) => [t.key, i]));
  const reaches = (from: string, target: string): boolean => {
    const seen = new Set<string>();
    const stack = [from];
    while (stack.length) {
      const key = stack.pop()!;
      if (key === target) return true;
      if (seen.has(key)) continue;
      seen.add(key);
      stack.push(...(byKey.get(key)?.dependsOn ?? []));
    }
    return false;
  };
  for (const task of cleaned) {
    for (const dep of [...task.dependsOn]) {
      if (order.get(dep)! > order.get(task.key)! && reaches(dep, task.key)) {
        task.dependsOn = task.dependsOn.filter((d) => d !== dep);
        issues.push({ task: task.key, dependency: dep, kind: "cycle" });
      }
    }
  }
  return { tasks: cleaned, issues };
}

/** True when the dependency graph has a cycle (for the editor's live validation). */
export function hasCycle(tasks: readonly PlanTaskLike[]): boolean {
  return cleanDependencies(tasks).issues.some((i) => i.kind === "cycle");
}

/** Tasks a given task (transitively) depends on — the editor uses it to forbid choosing a dependent as a dependency. */
export function dependentsOf(tasks: readonly PlanTaskLike[], key: string): Set<string> {
  const reverse = new Map<string, string[]>();
  for (const t of tasks) for (const d of t.dependsOn) reverse.set(d, [...(reverse.get(d) ?? []), t.key]);
  const out = new Set<string>();
  const stack = [...(reverse.get(key) ?? [])];
  while (stack.length) {
    const k = stack.pop()!;
    if (out.has(k)) continue;
    out.add(k);
    stack.push(...(reverse.get(k) ?? []));
  }
  return out;
}

/**
 * Normalise weights to integers summing to exactly 100 (largest-remainder method; ties keep input order).
 * All-zero or empty input splits evenly.
 */
export function normaliseWeights(weights: readonly number[]): number[] {
  if (weights.length === 0) return [];
  const clean = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const sum = clean.reduce((a, b) => a + b, 0);
  const base = sum > 0 ? clean.map((w) => (w / sum) * 100) : clean.map(() => 100 / clean.length);
  const floors = base.map(Math.floor);
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = base
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floors[i] += 1;
    remainder -= 1;
  }
  return floors;
}

export function weightsSum(weights: readonly number[]): number {
  return Math.round(weights.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) * 100) / 100;
}
