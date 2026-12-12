"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { AccountMenu } from "./account-menu";
import { cx, frameClass } from "./editorial";
import { LocaleSwitch } from "./locale-switch";
import { routes } from "./routes";
import { signOut } from "./session-client";
import styles from "./shell.module.css";
import type { ShellViewer } from "./types";
import { Wordmark } from "./wordmark";

const NAV = [
  { key: "discover", href: routes.discover },
  { key: "briefs", href: routes.briefs },
  { key: "houses", href: routes.houses },
] as const;

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const navLinkClass =
  "relative py-1 text-ui-sm tracking-caps uppercase text-ink-2 transition-colors duration-[var(--a-dur-1)] ease-atelier-out hover:text-ink aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-0 aria-[current=page]:after:-bottom-[3px] aria-[current=page]:after:h-px aria-[current=page]:after:bg-ink";

export function HeaderBar({ viewer, showAccount = true }: { viewer: ShellViewer | null; showAccount?: boolean }) {
  const t = useTranslations("shell");
  const pathname = usePathname() ?? "/";

  return (
    <div className={cx(frameClass, "flex h-14 items-center gap-8 lg:gap-12")}>
      <Wordmark />

      <nav aria-label={t("nav.label")} className="hidden lg:block">
        <ul className="flex items-center gap-8">
          {NAV.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                className={navLinkClass}
              >
                {t(`nav.${item.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="ml-auto hidden items-center gap-6 lg:flex">
        <LocaleSwitch />
        {showAccount && <span aria-hidden="true" className="h-4 w-px bg-line" />}
        {showAccount &&
          (viewer ? (
            <>
              <Link
                href={routes.studio}
                aria-current={isActive(pathname, routes.studio) ? "page" : undefined}
                className={navLinkClass}
              >
                {t("nav.studio")}
              </Link>
              <AccountMenu viewer={viewer} />
            </>
          ) : (
            <>
              <Link href={routes.signin} className={navLinkClass}>
                {t("account.signIn")}
              </Link>
              <Link
                href={routes.signup}
                className="inline-flex h-8 items-center bg-ink px-3.5 text-ui-sm tracking-caps text-ink-inverse uppercase transition-colors duration-[var(--a-dur-1)] ease-atelier-out hover:bg-ink-2"
              >
                {t("account.join")}
              </Link>
            </>
          ))}
      </div>

      <MobileMenu viewer={viewer} showAccount={showAccount} pathname={pathname} />
    </div>
  );
}

function MobileMenu({
  viewer,
  showAccount,
  pathname,
}: {
  viewer: ShellViewer | null;
  showAccount: boolean;
  pathname: string;
}) {
  const t = useTranslations("shell");
  // The sheet belongs to the page it was opened on: any navigation (links, back button) closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  const [signOutFailed, setSignOutFailed] = useState(false);

  const items = [
    ...NAV.map((n) => ({ key: n.key, href: n.href, label: t(`nav.${n.key}`) })),
    ...(viewer ? [{ key: "studio", href: routes.studio, label: t("nav.studio") }] : []),
  ];

  async function handleSignOut() {
    setSignOutFailed(false);
    const ok = await signOut();
    if (!ok) {
      setSignOutFailed(true);
      return;
    }
    window.location.assign(routes.home);
  }

  return (
    <div className="ml-auto lg:hidden">
      <Button
        onPress={() => setOpen(true)}
        aria-expanded={open}
        className="flex h-9 items-center gap-2 text-ui-sm tracking-caps text-ink uppercase outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-focus"
      >
        <span aria-hidden="true" className="flex w-4 flex-col gap-[5px]">
          <span className="h-px w-full bg-ink" />
          <span className="h-px w-full bg-ink" />
        </span>
        {t("menu.open")}
      </Button>
      <ModalOverlay isOpen={open} onOpenChange={setOpen} isDismissable className={styles.overlay}>
        <Modal className={styles.sheet}>
          <Dialog aria-label={t("menu.title")} className="flex h-full flex-col outline-none">
            <div className={cx(frameClass, "flex h-14 shrink-0 items-center border-b border-line")}>
              <Wordmark />
              <Heading slot="title" className="sr-only">
                {t("menu.title")}
              </Heading>
              <Button
                slot="close"
                className="ml-auto flex h-9 items-center text-ui-sm tracking-caps text-ink uppercase outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-focus"
              >
                {t("menu.close")}
              </Button>
            </div>
            <nav aria-label={t("nav.label")} className={cx(frameClass, "flex-1 overflow-y-auto pt-8 pb-10")}>
              <ol className="flex flex-col">
                {items.map((item, i) => (
                  <li key={item.key} className="border-b border-line">
                    <Link
                      href={item.href}
                      aria-current={isActive(pathname, item.href) ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className="group flex items-baseline gap-4 py-4 text-ink"
                    >
                      <span className="w-6 font-mono text-label text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                      <span className="font-display text-display-md group-aria-[current=page]:italic">
                        {item.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
              <div className="mt-10 flex flex-col gap-8">
                <LocaleSwitch size="lg" />
                {showAccount &&
                  (viewer ? (
                    <div className="flex flex-col gap-3 text-body-sm">
                      <Link href={routes.folio(viewer.handle)} className="text-ink underline-offset-4 hover:underline">
                        {t("account.folio")}
                      </Link>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="self-start text-ink-2 underline-offset-4 hover:underline"
                      >
                        {t("account.signOut")}
                      </button>
                      <p role="status" className="text-ui-md text-danger">
                        {signOutFailed ? t("account.signOutFailed") : null}
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-6">
                      <Link
                        href={routes.signup}
                        className="inline-flex h-11 items-center bg-ink px-5 text-ui-md tracking-caps text-ink-inverse uppercase"
                      >
                        {t("account.join")}
                      </Link>
                      <Link
                        href={routes.signin}
                        className="text-ui-md tracking-caps text-ink uppercase underline-offset-4 hover:underline"
                      >
                        {t("account.signIn")}
                      </Link>
                    </div>
                  ))}
              </div>
            </nav>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </div>
  );
}
