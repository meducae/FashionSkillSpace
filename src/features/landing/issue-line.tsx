import type { ReactNode } from "react";
import { cx } from "@/features/shell/editorial";

/**
 * A band opens with a full-width 1 px ink rule over a mono issue line ("Nº 02 — Create"), as in an editorial issue
 * (design-system §6). `id` makes the band an anchor target for the masthead's chapter links.
 */
export function IssueLine({ children, aside, className }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-ink pt-2.5", className)}>
      <p className="font-mono text-label text-ink uppercase">{children}</p>
      {aside ? <div className="font-mono text-label text-ink-2 uppercase">{aside}</div> : null}
    </div>
  );
}
