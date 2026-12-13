/**
 * The global places and the Create action (UX v3, D-022 §1 and §3; glossary §1). OWNER: atelier-uipub.
 * Pure, so the header, the phone bottom bar and the tests share one definition:
 *  - everyone: Discover; signed in: Projects (the /studio home) and Profile (their own portfolio);
 *  - houses see Briefs (their /studio home leads with the house's briefs) and Talent instead of Projects;
 *  - Create (FDS, D-023): Create a design (/create, no 3D model needed), Use a template (a library base garment),
 *    Import 3D (pick a project, then upload) and New project for makers; houses write a brief instead of the last two.
 */
import type { IconName } from "@/icons";
import { routes } from "./routes";
import type { ShellViewer } from "./types";

export type NavKey = "discover" | "projects" | "briefs" | "talent" | "profile";
export type CreateKey = "design" | "template" | "import" | "project" | "brief";

export interface NavItem {
  key: NavKey;
  href: string;
  icon: IconName;
  current: boolean;
}

export interface CreateItem {
  id: CreateKey;
  icon: IconName;
  /** Navigates; items without an href are actions the caller handles (the Import 3D picker, the New project dialog). */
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
  const items: Omit<NavItem, "current">[] = [{ key: "discover", href: routes.discover, icon: "grid" }];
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
 * What Create offers. Signed out it is the design builder alone (it works without an account until the design is saved).
 * Signed in: a design or a template; makers can also import their own 3D garment into a project or start a project;
 * houses write a brief (they have no projects of their own to import into).
 */
export function createItems(viewer: Viewer | null): CreateItem[] {
  const design: CreateItem = { id: "design", icon: "garment", href: routes.create };
  if (!viewer) return [design];
  const items: CreateItem[] = [design, { id: "template", icon: "hanger", href: routes.createTemplate }];
  if (viewer.isBrandRep) items.push({ id: "brief", icon: "brief", href: routes.studioNewBrief });
  else items.push({ id: "import", icon: "upload" }, { id: "project", icon: "layers" });
  return items;
}
