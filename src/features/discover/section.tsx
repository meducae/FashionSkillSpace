import Link from "next/link";
import type { ReactNode } from "react";
import { cx, Eyebrow } from "@/features/shell/editorial";
import { RetryButton } from "@/features/shell/retry-button";

export type SectionState = "ready" | "empty" | "error";

/** A titled band of the page with its own empty and error states (one failing source never blanks the page). */
export function DiscoverSection({
  id,
  index,
  title,
  lede,
  all,
  state,
  emptyText,
  errorText,
  retryLabel,
  children,
  className,
}: {
  id: string;
  index?: string;
  title: string;
  lede?: string;
  all?: { href: string; label: string } | null;
  state: SectionState;
  emptyText: string;
  errorText: string;
  retryLabel: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={cx("py-12 lg:py-16", className)}>
      <header className="mb-6 grid grid-cols-1 gap-x-6 gap-y-3 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          {index ? <Eyebrow>{index}</Eyebrow> : null}
          <h2 id={`${id}-title`} className="mt-2 font-display text-display-md">
            {title}
          </h2>
        </div>
        <div className="flex flex-col gap-3 lg:col-span-5 lg:items-end lg:text-right">
          {lede ? <p className="max-w-[46ch] text-body-sm text-ink-2">{lede}</p> : null}
          {all && state === "ready" ? (
            <Link
              href={all.href}
              className="text-ui-sm tracking-caps text-ink uppercase underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              {all.label} →
            </Link>
          ) : null}
        </div>
      </header>
      {state === "error" ? (
        <div role="alert" className="flex flex-wrap items-center gap-4 border-t border-line py-8">
          <p className="text-body-sm text-ink-2">{errorText}</p>
          <RetryButton label={retryLabel} />
        </div>
      ) : state === "empty" ? (
        <p className="border-t border-line py-8 text-body-sm text-ink-3">{emptyText}</p>
      ) : (
        children
      )}
    </section>
  );
}
