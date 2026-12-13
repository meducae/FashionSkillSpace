"use client";
/**
 * BottomNav: the phone's primary navigation, a soft bar floating above the home indicator. OWNER: atelier-components.
 *
 *   <BottomNav aria-label={t("nav.main")} hideFrom="lg">
 *     <BottomNavItem href="/discover" icon={<Icon name="discover" size={22} />} isCurrent>Discover</BottomNavItem>
 *     <BottomNavItem href="/studio" icon={…}>Projects</BottomNavItem>
 *     <CreateMenu appearance="bottom-nav" items={…} />
 *     <BottomNavItem href="/folio/…" icon={…}>Profile</BottomNavItem>
 *   </BottomNav>
 *
 * - Items are real links (next/link) with aria-current="page"; every target is at least 56 × 44 px.
 * - Any other child (the Create action) sits in the bar at its natural width.
 * - Hidden from `hideFrom` up ("md" = 768 px, "lg" = 1024 px, false = always shown).
 * - Slides away while the on-screen keyboard is open, so it never covers the field being typed in.
 * - Pages keep their last content clear of it with `pb-(--ui-bottom-nav-h)` below the same breakpoint; sticky-bottom
 *   UI offsets by the same variable. Toasts lift above it on their own.
 */
import NextLink from "next/link";
import { Children, isValidElement, type ReactNode } from "react";
import { cx } from "./cx";
import { nativeFocusRing } from "./focus";
import { useKeyboardOpen } from "./use-visual-viewport";

export interface BottomNavProps {
  /** Names the navigation landmark. */
  "aria-label": string;
  /** Breakpoint from which the bar is hidden. Default "md". */
  hideFrom?: "md" | "lg" | false;
  children: ReactNode;
  className?: string;
}

export function BottomNav({ "aria-label": label, hideFrom = "md", children, className }: BottomNavProps) {
  const keyboardOpen = useKeyboardOpen();
  return (
    <nav
      aria-label={label}
      data-ui-bottom-nav=""
      data-hide-from={hideFrom || "never"}
      data-keyboard={keyboardOpen || undefined}
      className={cx(
        "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(8px,env(safe-area-inset-bottom))]",
        hideFrom === "md" && "md:hidden",
        hideFrom === "lg" && "lg:hidden",
        "transition-[translate,opacity] duration-(--a-dur-2) ease-atelier-out",
        "data-keyboard:pointer-events-none data-keyboard:translate-y-[calc(100%+8px)] data-keyboard:opacity-0",
        className,
      )}
    >
      <ul
        className={cx(
          "pointer-events-auto mx-auto my-0 flex h-16 max-w-[480px] list-none items-center gap-1 rounded-pill px-2",
          "bg-(color:--ui-overlay-bg) shadow-[var(--ui-shadow-float)] ring-1 ring-[color:var(--ui-overlay-ring)]",
        )}
      >
        {Children.map(children, (child) => {
          if (child == null || child === false) return null;
          const isItem = isValidElement(child) && child.type === BottomNavItem;
          return <li className={cx("flex min-w-0 justify-center", isItem ? "flex-1" : "flex-none px-1")}>{child}</li>;
        })}
      </ul>
    </nav>
  );
}

export interface BottomNavItemProps {
  href: string;
  /** ~22 px icon from @/icons. */
  icon: ReactNode;
  isCurrent?: boolean;
  /** The visible label. */
  children: ReactNode;
}

export function BottomNavItem({ href, icon, isCurrent = false, children }: BottomNavItemProps) {
  return (
    <NextLink
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      data-current={isCurrent || undefined}
      className={cx(
        "group/nav flex h-14 w-full min-w-14 flex-col items-center justify-center gap-1 rounded-pill px-1 no-underline",
        "text-ink-3 transition-[color,scale] duration-(--a-dur-1) ease-atelier-out hover:text-ink-2 active:scale-95",
        "data-current:text-ink",
        nativeFocusRing,
      )}
    >
      <span
        aria-hidden
        className={cx(
          "flex h-7 w-12 items-center justify-center rounded-pill transition-colors duration-(--a-dur-2) ease-atelier-out",
          "group-data-current/nav:bg-(color:--ui-tone-2)",
        )}
      >
        {icon}
      </span>
      <span className="max-w-full truncate text-(length:--ui-label-fs) leading-none font-medium">{children}</span>
    </NextLink>
  );
}
