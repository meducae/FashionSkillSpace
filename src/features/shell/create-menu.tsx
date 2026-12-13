"use client";
/**
 * The global Create action (D-022 §1): Garment (the builder), Project (makers), Brief (houses). OWNER: atelier-uipub.
 * Drawn by components' CreateMenu (header popover / phone action sheet). When there is only one thing to create
 * (signed out: the builder, which works without an account until the piece is created), Create goes straight there.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Icon } from "@/icons";
import { CreateMenu } from "@/ui";
import { buttonStyles } from "@/ui/button-styles";
import { cx } from "@/ui/cx";
import { nativeFocusRing } from "@/ui/focus";
import { createItems } from "./nav-model";
import type { ShellViewer } from "./types";

// Loaded only when someone starts a project from here.
const NewProjectDialog = dynamic(() => import("@/features/studio/new-project").then((m) => m.NewProjectDialog), {
  ssr: false,
});

export function ShellCreate({ viewer, appearance }: { viewer: ShellViewer | null; appearance: "header" | "bottom-nav" }) {
  const t = useTranslations("shell.create");
  const [projectOpen, setProjectOpen] = useState(false);
  const items = createItems(viewer);
  const label = t("label");

  const only = items.length === 1 ? items[0] : null;
  if (only?.href) {
    // The same faces as components' CreateMenu triggers: the header pill, and in the bar the filled pill over its word.
    return appearance === "header" ? (
      <Link href={only.href} className={buttonStyles({ variant: "primary", size: "sm" })}>
        <Icon name="plus" size={16} />
        {label}
      </Link>
    ) : (
      <Link
        href={only.href}
        className={cx(
          "group/create flex h-14 w-full min-w-11 flex-col items-center justify-center gap-1 rounded-pill px-0.5 font-text text-ink no-underline transition-[scale] duration-(--a-dur-1) ease-atelier-out active:scale-95",
          nativeFocusRing,
        )}
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-12 items-center justify-center rounded-pill bg-surface-inverse text-ink-inverse transition-colors duration-(--a-dur-1) ease-atelier-out group-hover/create:bg-surface-inverse/88"
        >
          <Icon name="plus" size={20} />
        </span>
        <span className="max-w-full truncate text-ui-xs leading-none font-medium tracking-[-0.01em]">{label}</span>
      </Link>
    );
  }

  return (
    <>
      <CreateMenu
        appearance={appearance}
        label={label}
        items={items.map((item) => ({
          id: item.id,
          label: t(item.id),
          description: t(`${item.id}Hint`),
          icon: <Icon name={item.icon} size={20} />,
          href: item.href,
          // Runs after the menu has closed and focus is back on Create, so the dialog returns focus there.
          onAction: item.id === "project" ? () => setProjectOpen(true) : undefined,
        }))}
      />
      {viewer && projectOpen ? (
        <NewProjectDialog defaultRole={viewer.primaryRole} isOpen onOpenChange={setProjectOpen} />
      ) : null}
    </>
  );
}
