"use client";
/**
 * The phone and tablet bar (D-022 §3): Discover · Projects · Create · Profile (houses: Discover · Briefs · Create ·
 * Talent · Profile; signed out: Discover · Create · Sign in). OWNER: atelier-uipub.
 * A soft floating bar with safe-area insets, 44 px targets and aria-current. It steps aside while a text field has
 * the keyboard, and never shows on the presentation or the guided demo page (lead, D-022 phase rules).
 *
 * Adapter: drawn here until components' BottomNav lands in @/ui (same items and the same --ui-bottom-nav-h padding).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Icon } from "@/icons";
import { CreateMenu } from "./create-menu";
import { cx } from "./editorial";
import { navItems, type NavItem } from "./nav-model";
import { routes } from "./routes";
import type { ShellViewer } from "./types";

const HIDDEN_ON = ["/presentation", "/demo"];

const itemClass =
  "flex min-h-11 min-w-14 flex-1 flex-col items-center justify-center gap-1 rounded-control px-1 text-ui-xs text-ink-3 transition-colors duration-[var(--a-dur-1)] hover:text-ink aria-[current=page]:text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus";

/** True while a field that raises the on-screen keyboard has focus. */
function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.isContentEditable ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        (el instanceof HTMLInputElement &&
          !["button", "checkbox", "radio", "range", "submit", "reset", "color", "file", "image"].includes(el.type)));
    const onIn = (e: FocusEvent) => setTyping(isField(e.target));
    const onOut = () => setTyping(isField(document.activeElement));
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);
  return typing;
}

export function BottomNav({ viewer }: { viewer: ShellViewer | null }) {
  const t = useTranslations("shell");
  const pathname = usePathname() ?? "/";
  const typing = useTyping();
  if (HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  const items = navItems(viewer, pathname);
  const create = <CreateMenu key="create" viewer={viewer} appearance="bottom-nav" />;
  const link = (item: NavItem) => (
    <Link key={item.key} href={item.href} aria-current={item.current ? "page" : undefined} className={itemClass}>
      <Icon name={item.icon} size={20} />
      <span className="max-w-full truncate">{t(`nav.${item.key}`)}</span>
    </Link>
  );

  // Create sits in the middle: after Discover and Projects (or Briefs) and before Profile (or Talent and Profile).
  const lead = items.slice(0, Math.min(2, items.length));
  const rest = items.slice(lead.length);
  const signIn = !viewer ? (
    <Link
      key="signin"
      href={`${routes.signin}?next=${encodeURIComponent(pathname)}`}
      aria-current={pathname === routes.signin ? "page" : undefined}
      className={itemClass}
    >
      <Icon name="sign-in" size={20} />
      <span className="max-w-full truncate">{t("account.signIn")}</span>
    </Link>
  ) : null;

  return (
    <>
      {/* Room for the bar at the end of the page (components' --ui-bottom-nav-h once their bar lands). */}
      <div
        aria-hidden="true"
        className="h-[var(--ui-bottom-nav-h,calc(4.75rem_+_max(env(safe-area-inset-bottom),0.625rem)))] shrink-0 lg:hidden"
      />
      <nav
        aria-label={t("nav.label")}
        className={cx(
          "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.625rem)] transition-transform duration-[var(--a-dur-2)] ease-atelier-out lg:hidden",
          typing && "translate-y-[calc(100%+1rem)]",
        )}
        aria-hidden={typing || undefined}
        inert={typing || undefined}
      >
        <div className="pointer-events-auto mx-auto flex h-16 max-w-md items-center gap-1 rounded-pill bg-surface px-2 shadow-overlay ring-1 ring-line">
          {viewer ? [...lead.map(link), create, ...rest.map(link)] : [...items.map(link), create, signIn]}
        </div>
      </nav>
    </>
  );
}
