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
 * - Every child takes one equal slot; CreateMenu appearance="bottom-nav" has the same icon-over-label footprint,
 *   so five slots fit at 320 px in ru/uz.
 * - Hidden from `hideFrom` up ("md" = 768 px, "lg" = 1024 px, false = always shown).
 * - Slides away (and goes inert) while the on-screen keyboard is open, so it never covers the field being typed in.
 * - `autoHide="landscape"`: on phones held sideways (little height) it tucks away while you scroll down and returns
 *   on scroll up, at the top or end of the page, and when focus enters it. Sticky UI drops back while it is away.
 * - Pages keep their last content clear of it with `pb-(--ui-bottom-nav-h)` below the same breakpoint; sticky-bottom
 *   UI offsets by the same variable. Toasts lift above it on their own.
 */
import NextLink from "next/link";
import { Children, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cx } from "./cx";
import { nativeFocusRing } from "./focus";
import { useKeyboardOpen } from "./use-visual-viewport";

export interface BottomNavProps {
  /** Names the navigation landmark. */
  "aria-label": string;
  /** Breakpoint from which the bar is hidden. Default "md". */
  hideFrom?: "md" | "lg" | false;
  /** "landscape": tuck away while scrolling down on phones held sideways. Default false. */
  autoHide?: "landscape" | false;
  children: ReactNode;
  className?: string;
}

/** Phones held sideways: little height to spare. */
const LANDSCAPE_PHONE = "(orientation: landscape) and (max-height: 32rem)";

function useTuckOnScroll(enabled: boolean, navRef: RefObject<HTMLElement | null>): [boolean, (tucked: boolean) => void] {
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const mq = window.matchMedia(LANDSCAPE_PHONE);
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 8;
        const focusedInside = navRef.current?.contains(document.activeElement) ?? false;
        if (!mq.matches || y < 8 || atEnd || focusedInside) setTucked(false);
        else if (y > lastY + 6) setTucked(true);
        else if (y < lastY - 6) setTucked(false);
        lastY = y;
      });
    };
    window.addEventListener("scroll", update, { passive: true });
    mq.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      mq.removeEventListener("change", update);
    };
  }, [enabled, navRef]);
  return [enabled && tucked, setTucked];
}

export function BottomNav({ "aria-label": label, hideFrom = "md", autoHide = false, children, className }: BottomNavProps) {
  const keyboardOpen = useKeyboardOpen();
  const navRef = useRef<HTMLElement>(null);
  const [tucked, setTucked] = useTuckOnScroll(autoHide === "landscape", navRef);
  return (
    <nav
      ref={navRef}
      aria-label={label}
      data-ui-bottom-nav=""
      data-hide-from={hideFrom || "never"}
      data-keyboard={keyboardOpen || undefined}
      data-tucked={tucked || undefined}
      // out of reach while the keyboard is up; a tucked bar stays focusable and comes back when focus enters it
      inert={keyboardOpen || undefined}
      onFocus={() => setTucked(false)}
      className={cx(
        "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(8px,env(safe-area-inset-bottom))]",
        hideFrom === "md" && "md:hidden",
        hideFrom === "lg" && "lg:hidden",
        "transition-[translate,opacity] duration-(--a-dur-2) ease-atelier-out",
        "data-keyboard:translate-y-[calc(100%+8px)] data-keyboard:opacity-0",
        "data-tucked:translate-y-[calc(100%+8px)] data-tucked:opacity-0",
        className,
      )}
    >
      <ul
        className={cx(
          // the bar itself takes taps only while it is shown
          "pointer-events-auto mx-auto my-0 flex h-16 max-w-[480px] list-none items-center rounded-pill px-1",
          "in-data-keyboard:pointer-events-none in-data-tucked:pointer-events-none",
          "bg-(color:--ui-overlay-bg) shadow-[var(--ui-shadow-float)] ring-1 ring-[color:var(--ui-overlay-ring)]",
        )}
      >
        {Children.map(children, (child) =>
          child == null || child === false ? null : <li className="flex min-w-0 flex-1 justify-center">{child}</li>,
        )}
      </ul>
    </nav>
  );
}

export interface BottomNavItemProps {
  href: string;
  /** 24 px icon from @/icons. */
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
        "group/nav flex h-14 w-full min-w-11 flex-col items-center justify-center gap-1 rounded-pill px-0.5 no-underline",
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
      <span className="max-w-full truncate text-ui-xs leading-none font-medium tracking-[-0.01em]">{children}</span>
    </NextLink>
  );
}
