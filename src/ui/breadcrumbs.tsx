"use client";
/**
 * Breadcrumbs — where you are in House › Brief › Project › Piece. The last crumb is the current page.
 *   <Breadcrumbs><Breadcrumb href="/studio">Studio</Breadcrumb><Breadcrumb>Linen coat</Breadcrumb></Breadcrumbs>
 */
import { useTranslations } from "next-intl";
import {
  Breadcrumb as RACBreadcrumb,
  Breadcrumbs as RACBreadcrumbs,
  Link as RACLink,
  composeRenderProps,
  type BreadcrumbProps as RACBreadcrumbProps,
  type BreadcrumbsProps as RACBreadcrumbsProps,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";

export function Breadcrumbs<T extends object>({ className, ...props }: RACBreadcrumbsProps<T>) {
  const t = useTranslations("ui");
  return (
    <RACBreadcrumbs
      aria-label={t("breadcrumbs")}
      {...props}
      className={cx("m-0 flex min-w-0 list-none items-center gap-1 p-0 font-text text-(length:--ui-fs-sm)", className)}
    />
  );
}

export interface BreadcrumbProps extends Omit<RACBreadcrumbProps, "children"> {
  href?: string;
  children: ReactNode;
}

export function Breadcrumb({ href, children, className, ...props }: BreadcrumbProps) {
  return (
    <RACBreadcrumb
      {...props}
      className={composeRenderProps(className, (cn) => cx("group/crumb flex min-w-0 items-center gap-1", cn))}
    >
      <RACLink
        href={href}
        className={cx(
          "min-w-0 truncate rounded-(--ui-r-control) text-ink-3 no-underline transition-colors duration-(--a-dur-1)",
          "data-hovered:text-ink data-current:font-medium data-current:text-ink data-disabled:cursor-default",
          href ? "cursor-pointer" : "cursor-default",
        )}
      >
        {children}
      </RACLink>
      <Glyph name="chevron-right" className="size-3 shrink-0 text-ink-3 group-last/crumb:hidden" />
    </RACBreadcrumb>
  );
}
