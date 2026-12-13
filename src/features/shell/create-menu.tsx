"use client";
/**
 * The global Create action (D-022 §1): Garment (the builder), Project (makers), Brief (houses). OWNER: atelier-uipub.
 * Header: the "+ Create" pill opening a menu. Phone bar: the centre action opening an action sheet.
 * When there is only one thing to create (signed out: the builder), Create goes straight there.
 *
 * Adapter: drawn here with react-aria until components' CreateMenu lands in @/ui; it already takes the same shape
 * (items { id, label, description, icon, href }, appearance, onAction after the menu has closed).
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Menu,
  MenuItem,
  MenuTrigger,
  ModalOverlay,
  Popover,
  Modal as RACModal,
} from "react-aria-components";
import { Icon } from "@/icons";
import { buttonStyles } from "@/ui/button-styles";
import { overlayShape, overlaySurface, popMotion } from "@/ui/overlay-styles";
import { cx } from "./editorial";
import { createItems, type CreateItem, type CreateKey } from "./nav-model";
import styles from "./shell.module.css";
import type { ShellViewer } from "./types";

// Loaded only when someone starts a project from here.
const NewProjectDialog = dynamic(() => import("@/features/studio/new-project").then((m) => m.NewProjectDialog), {
  ssr: false,
});

type Appearance = "header" | "bottom-nav";

const focusRing =
  "outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-solid data-focus-visible:outline-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus";

/** The centre of the phone bar: a raised round action with its word under it, like the places beside it. */
const barAction = cx(
  "group flex min-h-11 min-w-16 flex-col items-center justify-center gap-1 rounded-control px-1 text-ui-xs text-ink",
  focusRing,
);
const barDisc =
  "grid size-11 place-items-center rounded-pill bg-surface-inverse text-ink-inverse transition-transform duration-[var(--a-dur-1)] group-data-pressed:scale-95 group-active:scale-95";

export function CreateMenu({ viewer, appearance }: { viewer: ShellViewer | null; appearance: Appearance }) {
  const t = useTranslations("shell.create");
  const items = createItems(viewer);
  const [projectOpen, setProjectOpen] = useState(false);

  const label = t("label");
  const single = items.length === 1 ? items[0] : null;

  function act(id: CreateKey) {
    // After the menu has closed and focus is back on Create, so the dialog restores focus there.
    if (id === "project") requestAnimationFrame(() => setProjectOpen(true));
  }

  const dialog =
    viewer && projectOpen ? (
      <NewProjectDialog defaultRole={viewer.primaryRole} isOpen={projectOpen} onOpenChange={setProjectOpen} />
    ) : null;

  if (single?.href) {
    return appearance === "header" ? (
      <Link href={single.href} className={cx(buttonStyles({ variant: "primary", size: "sm" }), "gap-1.5")}>
        <Icon name="plus" size={16} />
        {label}
      </Link>
    ) : (
      <Link href={single.href} className={barAction}>
        <span aria-hidden="true" className={barDisc}>
          <Icon name="plus" size={20} />
        </span>
        {label}
      </Link>
    );
  }

  return appearance === "header" ? (
    <>
      <MenuTrigger>
        <Button className={cx(buttonStyles({ variant: "primary", size: "sm" }), "gap-1.5")}>
          <Icon name="plus" size={16} />
          {label}
        </Button>
        <Popover
          placement="bottom end"
          offset={10}
          className={cx(overlaySurface, overlayShape.menu, popMotion, "w-80 p-1.5")}
        >
          <Menu aria-label={t("menu")} className="outline-none" onAction={(key) => act(key as CreateKey)}>
            {items.map((item) => (
              <MenuItem
                key={item.id}
                id={item.id}
                href={item.href}
                textValue={t(item.id)}
                className="flex cursor-default items-start gap-3 rounded-(--ui-r-row) px-2.5 py-2.5 outline-none data-focused:bg-(color:--ui-tone-2) data-pressed:bg-(color:--ui-tone-3)"
              >
                <ItemBody item={item} />
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
      {dialog}
    </>
  ) : (
    <>
      <DialogTrigger>
        <Button className={barAction}>
          <span aria-hidden="true" className={barDisc}>
            <Icon name="plus" size={20} />
          </span>
          {label}
        </Button>
        <ModalOverlay
          isDismissable
          className="fixed inset-0 z-50 flex items-end bg-scrim data-entering:animate-[ui-fade-in_var(--a-dur-2)_var(--a-ease-out)] data-exiting:animate-[ui-fade-out_var(--a-dur-1)_var(--a-ease-out)]"
        >
          <RACModal
            className={cx(
              styles.riseSheet,
              "w-full rounded-t-(--ui-r-menu) bg-(color:--ui-overlay-bg) pb-[max(env(safe-area-inset-bottom),1rem)] text-ink ring-1 ring-[color:var(--ui-overlay-ring)] outline-none",
            )}
          >
            <Dialog aria-labelledby="create-sheet-title" className="outline-none">
              {({ close }) => (
                <div className="px-4 pt-3">
                  <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-10 rounded-pill bg-line" />
                  <Heading id="create-sheet-title" slot="title" className="px-2 pb-2 text-ui-md text-ink-2">
                    {t("menu")}
                  </Heading>
                  <ul className="flex flex-col">
                    {items.map((item) => (
                      <li key={item.id}>
                        {item.href ? (
                          <Link href={item.href} onClick={close} className={sheetRow}>
                            <ItemBody item={item} />
                          </Link>
                        ) : (
                          <button
                            type="button"
                            className={cx(sheetRow, "w-full text-left")}
                            onClick={() => {
                              close();
                              act(item.id);
                            }}
                          >
                            <ItemBody item={item} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Dialog>
          </RACModal>
        </ModalOverlay>
      </DialogTrigger>
      {dialog}
    </>
  );
}

const sheetRow = cx(
  "flex min-h-14 items-center gap-3 rounded-(--ui-r-row) px-2 py-2.5 hover:bg-(color:--ui-tone-2) active:bg-(color:--ui-tone-3)",
  focusRing,
);

function ItemBody({ item }: { item: CreateItem }) {
  const t = useTranslations("shell.create");
  return (
    <>
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-2 text-ink"
      >
        <Icon name={item.icon} size={20} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-ui-md text-ink">{t(item.id)}</span>
        <span className="text-ui-sm text-ink-3">{t(`${item.id}Hint`)}</span>
      </span>
    </>
  );
}
