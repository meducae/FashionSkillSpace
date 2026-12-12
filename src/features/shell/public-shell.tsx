import type { ReactNode } from "react";
import { cx } from "./editorial";
import { MAIN_ID, SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { getPublicViewer, toShellViewer } from "./viewer";

/** Header + main landmark + colophon footer for every public experience (not the atelier workspace). */
export async function PublicShell({ children, mainClassName }: { children: ReactNode; mainClassName?: string }) {
  const viewer = toShellViewer(await getPublicViewer());
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <SiteHeader viewer={viewer} />
      <main id={MAIN_ID} tabIndex={-1} className={cx("flex-1 outline-none", mainClassName)}>
        {children}
      </main>
      <SiteFooter viewer={viewer} />
    </div>
  );
}
