"use client";
/**
 * The phone and tablet bar (D-022 §3): Discover · Projects · Create · Profile (houses: Discover · Briefs · Create ·
 * Talent · Profile; signed out: Discover · Create · Sign in). OWNER: atelier-uipub. Drawn by components' BottomNav
 * (safe-area insets, 44 px targets, aria-current, steps aside while the keyboard is open). Not on the presentation or
 * the guided demo page (lead, D-022 phase rules).
 * Phones held sideways tuck the bar away while you scroll down (components' autoHide="landscape": back on scroll up, at
 * the ends, while focus is in it; sticky UI drops with it). Portrait keeps it in place, like a tab bar (QA, UX v3).
 */
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "@/icons";
import { BottomNav, BottomNavItem } from "@/ui";
import { ShellCreate } from "./create-menu";
import { navItems, type NavItem } from "./nav-model";
import { routes } from "./routes";
import type { ShellViewer } from "./types";

const HIDDEN_ON = ["/presentation", "/demo"];
export function ShellBottomNav({ viewer }: { viewer: ShellViewer | null }) {
  const t = useTranslations("shell");
  const pathname = usePathname() ?? "/";
  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  const items = navItems(viewer, pathname);
  const item = (i: NavItem) => (
    <BottomNavItem key={i.key} href={i.href} icon={<Icon name={i.icon} size={20} />} isCurrent={i.current}>
      {/* The bar's slots are ~58 px at 320: Discover takes its short form there (product: uz «Kashf»). */}
      {t(i.key === "discover" ? "nav.discoverShort" : `nav.${i.key}`)}
    </BottomNavItem>
  );
  const create = <ShellCreate key="create" viewer={viewer} appearance="bottom-nav" />;

  // Create sits in the middle: after Discover and Projects (or Briefs), before Profile (or Talent and Profile).
  const lead = items.slice(0, 2);
  const children = viewer
    ? [...lead.map(item), create, ...items.slice(lead.length).map(item)]
    : [
        ...items.map(item),
        create,
        <BottomNavItem
          key="signin"
          href={`${routes.signin}?next=${encodeURIComponent(pathname)}`}
          icon={<Icon name="sign-in" size={20} />}
          isCurrent={pathname === routes.signin}
        >
          {t("account.signIn")}
        </BottomNavItem>,
      ];

  return (
    <>
      {/* Room for the bar at the end of every page, so the footer's last row is never under it. */}
      <div aria-hidden="true" className="h-(--ui-bottom-nav-h) shrink-0 lg:hidden" />
      <BottomNav aria-label={t("nav.label")} hideFrom="lg" autoHide="landscape">
        {children}
      </BottomNav>
    </>
  );
}
