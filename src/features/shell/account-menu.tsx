"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button, Header, Menu, MenuItem, MenuSection, MenuTrigger, Popover, Separator } from "react-aria-components";
import { overlayShape, overlaySurface, popMotion } from "@/ui/overlay-styles";
import { cx } from "./editorial";
import { Monogram } from "./monogram";
import { routes } from "./routes";
import { signOut } from "./session-client";
import type { ShellViewer } from "./types";

const itemClass =
  "flex cursor-default items-center justify-between gap-6 rounded-(--ui-r-row) px-2.5 py-2 text-ui-md text-ink outline-none data-focused:bg-(color:--ui-tone-2) data-pressed:bg-(color:--ui-tone-3)";

export function AccountMenu({ viewer }: { viewer: ShellViewer }) {
  const t = useTranslations("shell.account");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function handleSignOut() {
    setFailed(false);
    startTransition(async () => {
      const ok = await signOut();
      if (!ok) {
        setFailed(true);
        return;
      }
      router.push(routes.home);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-3">
      <span role="status" aria-live="polite" className="text-ui-sm text-danger">
        {failed ? t("signOutFailed") : pending ? <span className="text-ink-3">{t("signingOut")}</span> : null}
      </span>
      <MenuTrigger>
        <Button className="flex items-center rounded-control outline-none data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-2 data-focus-visible:outline-focus">
          {/* The visible initials are part of the name (WCAG 2.5.3): "NR Nilufar Rashidova, Account menu". */}
          <Monogram name={viewer.name} avatarUrl={viewer.avatarUrl} size={30} labelled />
          <span className="sr-only">
            {" "}
            {viewer.name}, {t("label")}
          </span>
        </Button>
        <Popover
          placement="bottom end"
          offset={10}
          className={cx(overlaySurface, overlayShape.menu, popMotion, "min-w-60 p-1.5")}
        >
          <Menu
            aria-label={t("label")}
            className="outline-none"
            onAction={(key) => {
              if (key === "signout") handleSignOut();
            }}
          >
            <MenuSection>
              <Header className="px-2.5 pt-1.5 pb-2">
                <span className="block text-ui-md text-ink">{viewer.name}</span>
                <span className="block font-mono text-label text-ink-3">@{viewer.handle}</span>
              </Header>
            </MenuSection>
            <Separator className="my-1 h-px bg-line" />
            <MenuItem id="signout" className={cx(itemClass, pending && "text-ink-3")} isDisabled={pending}>
              {t("signOut")}
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
    </div>
  );
}
