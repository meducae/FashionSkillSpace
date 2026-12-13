"use client";
/**
 * CreateMenu: the one "Create" entry point (D-022). OWNER: atelier-components.
 *
 *   <CreateMenu items={[
 *     { id: "garment", label: "Garment", description: "Choose a pattern, fabrics and colours", icon: …, href: "/create" },
 *     { id: "project", label: "Project", description: "A shared space for a collection", icon: …, onAction: openNewProject },
 *   ]} />
 *
 * - appearance "header" (default): a primary "+ Create" pill opening a menu popover.
 * - appearance "bottom-nav": the bar's centre pill opening an action sheet (BottomSheet) with 56 px rows.
 * - `href` items navigate (RAC RouterProvider → Next router). `onAction` items (and the menu's `onAction(id)`) run
 *   only after the menu or sheet has closed and focus is back on the Create button, so they can open a dialog whose
 *   focus later returns to Create.
 */
import { useTranslations } from "next-intl";
import { Menu as RACMenu, MenuItem as RACMenuItem, MenuTrigger as RACMenuTrigger, type Key } from "react-aria-components";
import { useRef, useState, type ReactNode } from "react";
import { BottomSheet } from "./bottom-sheet";
import { Button } from "./button";
import { cx } from "./cx";
import { Glyph } from "./glyphs";
import { listRow } from "./list-box";
import { Popover } from "./popover";

export interface CreateMenuItem {
  id: string;
  label: string;
  /** One line under the label. */
  description?: string;
  /** ~20 px icon from @/icons. */
  icon?: ReactNode;
  href?: string;
  onAction?: () => void;
  isDisabled?: boolean;
}

export interface CreateMenuProps {
  items: CreateMenuItem[];
  appearance?: "header" | "bottom-nav";
  /** Default: ui "Create". */
  label?: string;
  /** Runs after close, for items without `href`. */
  onAction?: (id: string) => void;
  className?: string;
}

function Row({ item, large }: { item: CreateMenuItem; large: boolean }) {
  return (
    <>
      {item.icon ? (
        <span
          aria-hidden
          className={cx(
            "flex shrink-0 items-center justify-center rounded-(--ui-r-control) bg-(color:--ui-tone-2) text-ink",
            large ? "size-11" : "size-9",
          )}
        >
          {item.icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium text-ink">{item.label}</span>
        {item.description ? (
          <span className={cx("text-ink-3", large ? "text-(length:--ui-fs-sm)" : "truncate text-(length:--ui-label-fs)")}>
            {item.description}
          </span>
        ) : null}
      </span>
      {large ? <Glyph name="chevron-right" className="size-4 shrink-0 text-ink-3" /> : null}
    </>
  );
}

export function CreateMenu({ items, appearance = "header", label, onAction, className }: CreateMenuProps) {
  const t = useTranslations("ui");
  const text = label ?? t("create.label");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pending = useRef<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const choose = (key: Key) => {
    const item = items.find((i) => i.id === String(key));
    if (item && !item.href) pending.current = item.id;
  };

  // After close: focus back on Create first, so a dialog opened by the action returns focus there.
  const flush = () => {
    const id = pending.current;
    pending.current = null;
    if (!id) return;
    window.setTimeout(() => {
      triggerRef.current?.focus({ preventScroll: true });
      items.find((i) => i.id === id)?.onAction?.();
      onAction?.(id);
    }, 0);
  };

  const disabledKeys = items.filter((i) => i.isDisabled).map((i) => i.id);

  if (appearance === "bottom-nav") {
    return (
      <>
        <Button
          ref={triggerRef}
          variant="primary"
          icon={<Glyph name="plus" />}
          aria-haspopup="dialog"
          aria-expanded={sheetOpen}
          onPress={() => setSheetOpen(true)}
          className={className}
        >
          {text}
        </Button>
        <BottomSheet
          isOpen={sheetOpen}
          onOpenChange={(open) => {
            setSheetOpen(open);
            if (!open) flush();
          }}
          title={text}
        >
          <RACMenu
            aria-label={text}
            items={items}
            disabledKeys={disabledKeys}
            onAction={(key) => {
              choose(key);
              setSheetOpen(false);
              flush();
            }}
            className="-mx-2 flex flex-col gap-1 outline-hidden"
          >
            {(item) => (
              <RACMenuItem
                id={item.id}
                href={item.href}
                textValue={item.label}
                className={cx(listRow, "min-h-16 gap-3 px-2 py-2 text-(length:--ui-fs-md)")}
              >
                <Row item={item} large />
              </RACMenuItem>
            )}
          </RACMenu>
        </BottomSheet>
      </>
    );
  }

  return (
    <RACMenuTrigger
      onOpenChange={(open) => {
        if (!open) flush();
      }}
    >
      <Button ref={triggerRef} variant="primary" size="sm" icon={<Glyph name="plus" />} className={className}>
        {text}
      </Button>
      <Popover placement="bottom end" shape="menu" className="w-[min(340px,calc(100vw-24px))]">
        <RACMenu
          aria-label={text}
          items={items}
          disabledKeys={disabledKeys}
          onAction={choose}
          className="flex flex-col p-1.5 font-text outline-hidden"
        >
          {(item) => (
            <RACMenuItem id={item.id} href={item.href} textValue={item.label} className={cx(listRow, "min-h-14 gap-3 py-2")}>
              <Row item={item} large={false} />
            </RACMenuItem>
          )}
        </RACMenu>
      </Popover>
    </RACMenuTrigger>
  );
}
