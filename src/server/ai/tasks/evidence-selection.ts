/**
 * Which evidence a talent ranking sees, per candidate (pure). Strongest first — the platform's `weight` already folds
 * in verifier credibility, outcome, scope, recency and repeats (D-011/D-012/D-016) — then newest first, then id for a
 * stable order. At most `perSkill` items per skill, so one heavily evidenced skill cannot crowd out the others, and
 * at most `cap` items overall. The order is kept: the prompt tells the model to cite the first supporting item.
 * OWNER: atelier-ai.
 */
export interface WeighedEvidence {
  id: string;
  weight: number;
  createdAt: string;
  skills: readonly string[];
}

export const EVIDENCE_PER_SKILL = 3;
export const EVIDENCE_CAP = 12;

export function byStrengthThenRecency(a: WeighedEvidence, b: WeighedEvidence): number {
  return b.weight - a.weight || (a.createdAt === b.createdAt ? 0 : a.createdAt < b.createdAt ? 1 : -1) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function selectEvidence<T extends WeighedEvidence>(items: readonly T[], perSkill = EVIDENCE_PER_SKILL, cap = EVIDENCE_CAP): T[] {
  const used = new Map<string, number>();
  const out: T[] = [];
  for (const item of [...items].sort(byStrengthThenRecency)) {
    if (out.length >= cap) break;
    // An item earns its place through any of its skills that still has room (no skills → one shared bucket).
    const keys = item.skills.length ? item.skills : ["(none)"];
    if (!keys.some((k) => (used.get(k) ?? 0) < perSkill)) continue;
    for (const k of keys) used.set(k, (used.get(k) ?? 0) + 1);
    out.push(item);
  }
  return out;
}
