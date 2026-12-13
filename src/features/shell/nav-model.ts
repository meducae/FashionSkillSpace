/**
 * The global places and the Create action (UX v3, D-022 §1 and §3; glossary §1). OWNER: atelier-uipub.
 * Pure, so the header, the phone bottom bar and the tests share one definition:
 *  - everyone: Discover; signed in: Projects (the /studio home) and Profile (their own portfolio);
 *  - houses see Briefs (their /studio home leads with the house's briefs) and Talent instead of Projects;
 *  - Create offers Garment (the builder at /create), Project (signed-in makers) and Brief (houses).
 */
import type { IconName } from "@/icons";
import { routes } from "./routes";
import type { ShellViewer } from "./types";

export type NavKey = "discover" | "projects" | "briefs" | "talent" | "profile";
export type CreateKey = "garment" | "project" | "brief";

export interface NavItem {
  key: NavKey;
  href: string;
  icon: IconName;
  current: boolean;
}

export interface CreateItem {
  id: CreateKey;
  icon: IconName;
  /** Navigates; items without an href are actions the caller handles (the New project dialog). */
  href?: string;
}

type Viewer = Pick<ShellViewer, "handle" | "isBrandRep">;

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

function profileHandle(pathname: string): string | null {
  const m = /^\/u\/([^/?#]+)/.exec(pathname);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]).toLowerCase();
  } catch {
    return m[1].toLowerCase();
  }
}

/** Which place a path belongs to: one current item at most, so the bar never lights two tabs. */
export function placeOf(viewer: Viewer | null, pathname: string): NavKey | null {
  const handle = profileHandle(pathname);
  if (handle !== null) return viewer && handle === viewer.handle.toLowerCase() ? "profile" : "discover";
  if (under(pathname, routes.discover) || under(pathname, routes.briefs) || under(pathname, routes.houses))
    return "discover";
  if (!viewer) return null;
  if (under(pathname, routes.studioTalent)) return viewer.isBrandRep ? "talent" : null;
  if (under(pathname, routes.studio) || under(pathname, "/projects")) return viewer.isBrandRep ? "briefs" : "projects";
  return null;
}

export function navItems(viewer: Viewer | null, pathname: string): NavItem[] {
  const place = placeOf(viewer, pathname);
  const items: Omit<NavItem, "current">[] = [{ key: "discover", href: routes.discover, icon: "navigate" }];
  if (viewer) {
    if (viewer.isBrandRep) {
      items.push(
        { key: "briefs", href: routes.studio, icon: "brief" },
        { key: "talent", href: routes.studioTalent, icon: "team" },
      );
    } else {
      items.push({ key: "projects", href: routes.studio, icon: "layers" });
    }
    items.push({
      key: "profile",
      href: routes.folio(viewer.handle),
      icon: "user",
    });
  }
  return items.map((i) => ({ ...i, current: i.key === place }));
}

/**
 * What Create offers. Signed out it is the builder alone (anyone can style a garment; creating the piece asks them to
 * sign in); makers can also start a project, houses a brief.
 */
export function createItems(viewer: Viewer | null): CreateItem[] {
  const items: CreateItem[] = [{ id: "garment", icon: "garment", href: routes.create }];
  if (viewer && !viewer.isBrandRep) items.push({ id: "project", icon: "layers" });
  if (viewer?.isBrandRep) items.push({ id: "brief", icon: "brief", href: routes.studioNewBrief });
  return items;
}
