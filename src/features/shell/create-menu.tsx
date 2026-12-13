"use client";
/**
 * The global Create action (D-022 §1, FDS D-023). OWNER: atelier-uipub. Create a design · Use a template · Import 3D ·
 * New project (houses: Write a brief instead of the last two). Drawn by components' CreateMenu (header popover / phone
 * action sheet). Signed out there is one thing to do, the design builder (it works until the design is saved), so
 * Create goes straight there.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Icon } from "@/icons";
import { CreateMenu } from "@/ui";
import { buttonStyles } from "@/ui/button-styles";
import { cx } from "@/ui/cx";
import { nativeFocusRing } from "@/ui/focus";
import { createItems } from "./nav-model";
import { routes } from "./routes";
import type { ShellViewer } from "./types";

// Loaded only when someone starts a project or an import from here.
const NewProjectDialog = dynamic(() => import("@/features/studio/new-project").then((m) => m.NewProjectDialog), {
  ssr: false,
});
const ImportPicker = dynamic(() => import("./import-picker").then((m) => m.ImportPicker), { ssr: false });

/** Which dialog Create opened: a plain new project, the Import 3D picker, or a new project made for an import. */
type Open = null | "project" | "import" | "importProject";

export function ShellCreate({ viewer, appearance }: { viewer: ShellViewer | null; appearance: "header" | "bottom-nav" }) {
  const t = useTranslations("shell.create");
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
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
          onAction: item.id === "project" || item.id === "import" ? () => setOpen(item.id as Open) : undefined,
        }))}
      />
      {viewer && open === "import" ? (
        <ImportPicker
          onOpenChange={(o) => setOpen(o ? "import" : null)}
          onNewProject={() => requestAnimationFrame(() => setOpen("importProject"))}
        />
      ) : null}
      {viewer && (open === "project" || open === "importProject") ? (
        <NewProjectDialog
          defaultRole={viewer.primaryRole}
          isOpen
          onOpenChange={(o) => setOpen(o ? open : null)}
          // Made for an import: go straight on to the project's upload dialog.
          onCreated={open === "importProject" ? (id) => router.push(routes.projectUpload(id)) : undefined}
        />
      ) : null}
    </>
  );
}
