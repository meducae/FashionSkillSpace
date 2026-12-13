import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/features/shell/editorial";
import { Icon } from "@/icons";
import { RetryButton } from "@/features/shell/retry-button";
import { buttonStyles } from "@/ui/button-styles";

export type SectionState = "ready" | "empty" | "error";

/** A titled band of the page with its own empty and error states (one failing source never blanks the page). */
export function DiscoverSection({
  id,
  title,
  lede,
  all,
  action,
  state,
  emptyText,
  errorText,
  retryLabel,
  children,
  className,
  titleHidden = false,
}: {
  id: string;
  title: string;
  /** Keep the heading for structure but don't show it (when a selected tab already says it). */
  titleHidden?: boolean;
  lede?: string;
  all?: { href: string; label: string } | null;
  /** The way in from what you see to making your own (UX v3: one Create, reachable from Discover); kept when empty. */
  action?: { href: string; label: string } | null;
  state: SectionState;
  emptyText: string;
  errorText: string;
  retryLabel: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cx("py-14 lg:py-20", className)}
    >
      {titleHidden ? (
        <h2 id={`${id}-title`} className="sr-only">
          {title}
        </h2>
      ) : (
        <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <h2
              id={`${id}-title`}
              className="font-display text-display-md font-bold max-[359px]:text-display-sm"
            >
              {title}
            </h2>
            {lede ? <p className="mt-2 text-ui-md text-ink-2">{lede}</p> : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {action && state !== "error" ? (
              <Link href={action.href} className={buttonStyles({ variant: "secondary", size: "sm" })}>
                <Icon name="plus" size={16} />
                {action.label}
              </Link>
            ) : null}
            {all && state === "ready" ? (
              <Link
                href={all.href}
                className="inline-flex items-center gap-1.5 rounded-control text-ui-md text-ink-2 transition-colors outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-focus"
              >
                {all.label}
                <Icon name="arrow-right" size={16} />
              </Link>
            ) : null}
          </div>
        </header>
      )}
      {state === "error" ? (
        <div role="alert" className="flex flex-wrap items-center gap-4 py-8">
          <p className="text-body-sm text-ink-2">{errorText}</p>
          <RetryButton label={retryLabel} />
        </div>
      ) : state === "empty" ? (
        <p className="py-8 text-body-md text-ink-2">{emptyText}</p>
      ) : (
        children
      )}
    </section>
  );
}
