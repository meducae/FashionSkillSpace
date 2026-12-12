/**
 * Folio summary numbers, derived only from the evidence the viewer can see.
 * Conservative by design: redacted evidence (from projects the viewer cannot see) counts as at most one extra
 * project, so the standing line can understate but never inflate someone's record.
 */
import type { EvidenceDTO, FolioDTO, UserSummary } from "@/contracts/domain";
import type { SkillId } from "@/contracts/skills";

export interface Standing {
  items: number;
  projects: number;
  reviewers: number;
}

export function computeStanding(evidence: readonly EvidenceDTO[]): Standing {
  const projects = new Set<string>();
  let hasHidden = false;
  const reviewers = new Set<string>();
  for (const e of evidence) {
    if (e.redacted) hasHidden = true;
    else if (e.project) projects.add(e.project.id);
    if (e.verifier) reviewers.add(e.verifier.id);
  }
  return { items: evidence.length, projects: projects.size + (hasHidden ? 1 : 0), reviewers: reviewers.size };
}

/** Evidence filtered to one skill, newest first (the ledger's reading order). */
export function evidenceForSkill(evidence: readonly EvidenceDTO[], skill: SkillId | null): EvidenceDTO[] {
  const list = skill ? evidence.filter((e) => e.skills.includes(skill)) : [...evidence];
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Names for version credits: project members of the Folio's projects, plus the Folio owner. */
export function creditNameIndex(folio: Pick<FolioDTO, "user" | "credits">): Map<string, UserSummary> {
  const index = new Map<string, UserSummary>([[folio.user.id, folio.user]]);
  for (const c of folio.credits) for (const m of c.project.members) index.set(m.user.id, m.user);
  return index;
}
