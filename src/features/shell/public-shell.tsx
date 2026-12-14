import type { CSSProperties, ReactNode } from "react";
import { ShellBottomNav } from "./bottom-nav";
import { cx } from "./editorial";
import { MAIN_ID, SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { getPublicViewer, toShellViewer } from "./viewer";

/**
 * Header + main landmark + colophon footer for every public experience (not the atelier workspace).
 * Public and auth pages keep to four radii (design-system §5: none, control, field, pill), so their secondary actions
 * are pills too; the signed-in Studio opts out and keeps the product's button radius.
 */
export async function PublicShell({
  children,
  mainClassName,
  pillActions = true,
}: {
  children: ReactNode;
  mainClassName?: string;
  pillActions?: boolean;
}) {
  const viewer = toShellViewer(await getPublicViewer());
  return (
    <div
      className="flex min-h-dvh flex-col bg-bg text-ink"
      style={pillActions ? ({ "--ui-r-button": "var(--radius-pill)" } as CSSProperties) : undefined}
    >
      <SiteHeader viewer={viewer} />
      <main id={MAIN_ID} tabIndex={-1} className={cx("flex-1 outline-none", mainClassName)}>
        {children}
      </main>
      <SiteFooter viewer={viewer} />
      <ShellBottomNav viewer={viewer} />
    </div>
  );
}
