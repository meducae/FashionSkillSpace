/**
 * Credits masthead: who did what, per role — the editorial way fashion credits work. Built from version credits
 * (immutable, attributable), never from activity counts. Approved contributions are counted separately because
 * only sign-off turns work into evidence.
 */
import type { ProjectMemberDTO, UserSummary, VersionSummary } from "@/contracts/domain";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";

export interface MastheadPerson {
  user: UserSummary;
  versions: number;
  approved: number;
  /** Most recent contribution text, preferring approved versions. */
  highlight: { text: string; versionNumber: number; designId: string; approved: boolean } | null;
}

export interface MastheadRole {
  role: ProjectRole;
  people: MastheadPerson[];
}

export function buildMasthead(
  versions: readonly VersionSummary[],
  members: readonly ProjectMemberDTO[],
  userById: (id: string) => UserSummary | undefined,
): MastheadRole[] {
  const byRole = new Map<ProjectRole, Map<string, MastheadPerson>>();
  const sorted = [...versions].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  for (const v of sorted) {
    for (const c of v.credits) {
      const user = userById(c.userId);
      if (!user) continue;
      let people = byRole.get(c.role);
      if (!people) byRole.set(c.role, (people = new Map()));
      let p = people.get(c.userId);
      if (!p) people.set(c.userId, (p = { user, versions: 0, approved: 0, highlight: null }));
      p.versions += 1;
      if (v.approved) p.approved += 1;
      const text = c.contribution.trim() || v.note.trim();
      if (text && (v.approved || !p.highlight?.approved)) {
        p.highlight = { text, versionNumber: v.number, designId: v.designId, approved: v.approved };
      }
    }
  }
  // Members with no credited version at all still appear under their roles (a masthead lists the whole team);
  // someone credited elsewhere is not repeated as "no credits" under their other roles.
  const credited = new Set<string>();
  for (const people of byRole.values()) for (const id of people.keys()) credited.add(id);
  for (const m of members) {
    if (credited.has(m.user.id)) continue;
    for (const role of m.roles) {
      let people = byRole.get(role);
      if (!people) byRole.set(role, (people = new Map()));
      if (!people.has(m.user.id)) people.set(m.user.id, { user: m.user, versions: 0, approved: 0, highlight: null });
    }
  }
  return PROJECT_ROLES.filter((r) => byRole.has(r)).map((role) => ({
    role,
    people: [...byRole.get(role)!.values()].sort(
      (a, b) => b.approved - a.approved || b.versions - a.versions || a.user.name.localeCompare(b.user.name),
    ),
  }));
}

/** The same masthead from the platform's per-role credit lists (listProjectCredits). */
export function mastheadFromCredits(
  credits: readonly { user: UserSummary; role: ProjectRole; contributions: { number: number; designId: string; contribution: string; approved: boolean }[] }[],
  members: readonly ProjectMemberDTO[],
): MastheadRole[] {
  const byRole = new Map<ProjectRole, MastheadPerson[]>();
  for (const c of credits) {
    const sorted = [...c.contributions].sort((a, b) => Number(b.approved) - Number(a.approved) || b.number - a.number);
    const top = sorted.find((x) => x.contribution.trim()) ?? null;
    const person: MastheadPerson = {
      user: c.user,
      versions: c.contributions.length,
      approved: c.contributions.filter((x) => x.approved).length,
      highlight: top ? { text: top.contribution.trim(), versionNumber: top.number, designId: top.designId, approved: top.approved } : null,
    };
    const list = byRole.get(c.role) ?? [];
    list.push(person);
    byRole.set(c.role, list);
  }
  const credited = new Set(credits.map((c) => c.user.id));
  for (const m of members) {
    if (credited.has(m.user.id)) continue;
    for (const role of m.roles) {
      const list = byRole.get(role) ?? [];
      list.push({ user: m.user, versions: 0, approved: 0, highlight: null });
      byRole.set(role, list);
    }
  }
  return PROJECT_ROLES.filter((r) => byRole.has(r)).map((role) => ({
    role,
    people: byRole.get(role)!.sort((a, b) => b.approved - a.approved || b.versions - a.versions || a.user.name.localeCompare(b.user.name)),
  }));
}
