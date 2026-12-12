/**
 * Discover's URL state (?view=&role=&skill=&category=). Parsed defensively: unknown values are ignored,
 * so a hand-edited or stale URL never breaks the page.
 */
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { SKILLS, type SkillId } from "@/contracts/skills";

export const DISCOVER_VIEWS = ["all", "briefs", "pieces", "people", "houses"] as const;
export type DiscoverView = (typeof DISCOVER_VIEWS)[number];

export interface DiscoverParams {
  view: DiscoverView;
  role: ProjectRole | null;
  skill: SkillId | null;
  category: string | null;
}

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseDiscoverParams(raw: Raw): DiscoverParams {
  const view = first(raw.view);
  const role = first(raw.role);
  const skill = first(raw.skill);
  // Categories are the designer's own text; the server matches them exactly, so keep their case.
  const category = first(raw.category)?.trim();
  return {
    view: (DISCOVER_VIEWS as readonly string[]).includes(view ?? "") ? (view as DiscoverView) : "all",
    role: (PROJECT_ROLES as readonly string[]).includes(role ?? "") ? (role as ProjectRole) : null,
    skill: (SKILLS as readonly string[]).includes(skill ?? "") ? (skill as SkillId) : null,
    category: category && /^[a-z0-9 _-]{1,40}$/.test(category) ? category : null,
  };
}

export function discoverHref(params: Partial<DiscoverParams>): string {
  const q = new URLSearchParams();
  if (params.view && params.view !== "all") q.set("view", params.view);
  if (params.role) q.set("role", params.role);
  if (params.skill) q.set("skill", params.skill);
  if (params.category) q.set("category", params.category);
  const s = q.toString();
  return s ? `/discover?${s}` : "/discover";
}

/** Which filters mean something for a given view (irrelevant ones are hidden, not silently ignored). */
export function filtersFor(view: DiscoverView): { role: boolean; skill: boolean; category: boolean } {
  switch (view) {
    case "briefs":
      return { role: true, skill: false, category: false };
    case "pieces":
      return { role: true, skill: false, category: true };
    case "people":
      return { role: true, skill: true, category: false };
    case "houses":
      return { role: false, skill: false, category: false };
    default:
      return { role: true, skill: true, category: true };
  }
}
