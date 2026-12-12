"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cx, frameClass } from "@/features/shell/editorial";
import { routes } from "@/features/shell/routes";
import { nativeFocusRing } from "@/ui/focus";
import { STUDIO_TOOLS } from "./flags";

/** Studio's own navigation (overview + house tools). Brand tools only appear for house representatives. */
export function StudioNav({ isBrandRep }: { isBrandRep: boolean }) {
  const t = useTranslations("studio.nav");
  const pathname = usePathname() ?? "";
  const items = [
    { key: "overview", href: routes.studio, active: pathname === routes.studio },
    ...(isBrandRep && STUDIO_TOOLS.newBrief
      ? [{ key: "newBrief", href: routes.studioNewBrief, active: pathname.startsWith(routes.studioNewBrief) }]
      : []),
    ...(isBrandRep && STUDIO_TOOLS.talent
      ? [{ key: "talent", href: routes.studioTalent, active: pathname.startsWith(routes.studioTalent) }]
      : []),
  ];
  return (
    <nav aria-label={t("label")} className="border-b border-line bg-surface">
      <ul className={cx(frameClass, "flex min-w-max items-center gap-1 overflow-x-auto py-2")}>
        {items.map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cx(
                "inline-flex h-8 items-center px-3 text-ui-md transition-colors duration-[var(--a-dur-1)]",
                nativeFocusRing,
                item.active ? "bg-ink text-ink-inverse" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
              )}
            >
              {t(item.key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
