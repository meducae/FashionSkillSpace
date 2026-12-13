import { getTranslations } from "next-intl/server";
import { HeaderBar } from "./header-bar";
import type { ShellViewer } from "./types";

export const MAIN_ID = "main";

export function SkipLink({ label }: { label: string }) {
  return (
    <a
      href={`#${MAIN_ID}`}
      className="fixed top-2 left-2 z-[70] -translate-y-24 bg-ink px-3 py-2 text-ui-md text-ink-inverse focus-visible:translate-y-0"
    >
      {label}
    </a>
  );
}

export async function SiteHeader({ viewer }: { viewer: ShellViewer | null }) {
  const t = await getTranslations("shell");
  return (
    <>
      <SkipLink label={t("skipToContent")} />
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <HeaderBar viewer={viewer} />
      </header>
    </>
  );
}
