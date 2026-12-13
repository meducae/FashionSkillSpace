"use client";
/**
 * The header (UX v3, D-022 §3). OWNER: atelier-uipub.
 * Desktop: the mark, the places (Discover · Projects · Profile; houses Discover · Briefs · Talent · Profile), then the
 * language, Create and the account. Phones and tablets keep the mark, the language and the account here; the places
 * and Create live in the bottom bar (bottom-nav.tsx), so nothing hides behind a menu.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { AccountMenu } from "./account-menu";
import { ShellCreate } from "./create-menu";
import { cx, frameClass } from "./editorial";
import { LocaleSwitch } from "./locale-switch";
import { navItems } from "./nav-model";
import { routes } from "./routes";
import type { ShellViewer } from "./types";
import { Wordmark } from "./wordmark";

const navLinkClass =
  "relative py-1 text-ui-lg text-ink-2 transition-colors duration-[var(--a-dur-1)] ease-atelier-out hover:text-ink aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:-bottom-[3px] aria-[current=page]:after:h-px aria-[current=page]:after:bg-ink";

export function HeaderBar({ viewer, showAccount = true }: { viewer: ShellViewer | null; showAccount?: boolean }) {
  const t = useTranslations("shell");
  const pathname = usePathname() ?? "/";
  const items = navItems(viewer, pathname);

  return (
    <div className={cx(frameClass, "flex h-14 items-center gap-8 lg:gap-12")}>
      <Wordmark />

      {showAccount ? (
        <nav aria-label={t("nav.label")} className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {items.map((item) => (
              <li key={item.key}>
                <Link href={item.href} aria-current={item.current ? "page" : undefined} className={navLinkClass}>
                  {t(`nav.${item.key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className="ml-auto flex items-center gap-4 lg:gap-6">
        <LocaleSwitch />
        {showAccount ? (
          <>
            <span aria-hidden="true" className="hidden h-4 w-px bg-line lg:block" />
            {!viewer ? (
              <Link href={routes.signin} className={cx(navLinkClass, "hidden lg:inline")}>
                {t("account.signIn")}
              </Link>
            ) : null}
            <span className="hidden lg:contents">
              <ShellCreate viewer={viewer} appearance="header" />
            </span>
            {viewer ? <AccountMenu viewer={viewer} /> : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
