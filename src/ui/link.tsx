"use client";
/**
 * Link — RAC Link navigating through the Next router (RouterProvider in src/app/providers.tsx) and
 * prefetching internal routes on hover/focus intent (Next prefetches only in production).
 *   inline — underlined, inside running text
 *   quiet  — no underline until hover; navigation lists, metadata
 * `isExternal` opens a new tab with rel="noopener noreferrer" and marks the link with a glyph.
 */
import { useRouter } from "next/navigation";
import { Link as RACLink, composeRenderProps, type LinkProps as RACLinkProps } from "react-aria-components";
import { forwardRef, useCallback, type ReactNode } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";

export interface LinkProps extends Omit<RACLinkProps, "children"> {
  variant?: "inline" | "quiet";
  isExternal?: boolean;
  children?: ReactNode;
}

function isInternal(href: string | undefined): href is string {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//");
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { variant = "inline", isExternal = false, className, children, onHoverStart, onFocus, ...props },
  ref,
) {
  const router = useRouter();
  const href = typeof props.href === "string" ? props.href : undefined;
  const prefetch = useCallback(() => {
    if (!isExternal && isInternal(href)) router.prefetch(href);
  }, [href, isExternal, router]);

  return (
    <RACLink
      ref={ref}
      {...props}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : null)}
      onHoverStart={(e) => {
        prefetch();
        onHoverStart?.(e);
      }}
      onFocus={(e) => {
        prefetch();
        onFocus?.(e);
      }}
      className={composeRenderProps(className, (cn) =>
        cx(
          "cursor-pointer rounded-(--ui-r-control) transition-[color,text-decoration-color] duration-(--a-dur-1) ease-atelier-out",
          "data-disabled:cursor-default data-disabled:opacity-40",
          variant === "inline" &&
            "text-ink underline decoration-line-strong decoration-1 underline-offset-[0.25em] data-hovered:decoration-ink",
          variant === "quiet" && "text-ink-2 no-underline data-hovered:text-ink data-current:text-ink",
          isExternal && "inline-flex items-baseline gap-1",
          cn,
        ),
      )}
    >
      {children}
      {isExternal ? <Glyph name="external-link" className="size-[0.85em] shrink-0 self-center opacity-60" /> : null}
    </RACLink>
  );
});
