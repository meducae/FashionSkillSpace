"use client";
/** The look: accessories styled with the garment (stylist's domain — capability look.compose). */
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Selection } from "react-aria-components";
import { Button, EmptyState, GridList, GridListItem, IconButton, PanelHeader } from "@/ui";
import { removeAccessory, updateAccessory } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { Swatch } from "../ui/Swatch";
import { WsIcon } from "../ui/icons";
import { canEditScope } from "../controller";
import { useWorkspace } from "../WorkspaceContext";
import { LibraryPanel } from "./LibraryPanel";

export function LookPanel() {
  const t = useTranslations("workspace");
  const { store, lookups, actions, caps } = useWorkspace();
  const { accessories, selected, viewing } = useStore(
    store,
    (s) => ({ accessories: (s.viewing?.state ?? s.history.present).accessories, selected: s.selectedAccessoryId, viewing: !!s.viewing }),
    shallowEqual,
  );
  const canCompose = canEditScope(caps, "accessory") && !viewing;
  const [adding, setAdding] = useState(false);

  return (
    <div className="flex flex-col">
      <PanelHeader
        title={t("look.title")}
        meta={accessories.length > 0 ? t("look.count", { count: accessories.length }) : undefined}
        actions={
          canCompose ? (
            <Button variant="quiet" size="xs" icon={<WsIcon name={adding ? "close" : "plus"} />} aria-expanded={adding} onPress={() => setAdding((v) => !v)}>
              {adding ? t("look.doneAdding") : t("look.add")}
            </Button>
          ) : null
        }
      />
      {adding && canCompose && (
        <div className="flex min-h-80 flex-col border-y border-line">
          <LibraryPanel only="accessories" />
        </div>
      )}
      {accessories.length === 0 ? (
        <EmptyState
          size="compact"
          title={t("look.emptyTitle")}
          description={canCompose ? t("look.emptyCompose") : t("look.emptyReadOnly")}
        />
      ) : (
        <GridList
          aria-label={t("look.title")}
          selectionMode="single"
          selectedKeys={selected ? [selected] : []}
          onSelectionChange={(keys: Selection) => {
            const id = keys === "all" ? null : ([...keys][0] as string | undefined);
            actions.selectAccessory(id ?? null);
            if (id) actions.setRightTab("inspector");
          }}
          className="px-1"
        >
          {accessories.map((acc) => {
            const item = lookups.libraryItemByAssetId(acc.assetId);
            const name = lookups.assetName(acc.assetId) ?? t("look.unknown");
            return (
              <GridListItem key={acc.id} id={acc.id} textValue={name}>
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Swatch thumbnail={item?.thumbnail} size={28} className={acc.visible ? "" : "opacity-40"} />
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className={`truncate ${acc.visible ? "text-ink" : "text-ink-3"}`}>{name}</span>
                    <span className="truncate text-ui-xs text-ink-3">{item ? item.category : acc.assetId}</span>
                  </span>
                  {canCompose && (
                    <>
                      <IconButton
                        size="xs"
                        variant="quiet"
                        label={acc.visible ? t("look.hide", { name }) : t("look.show", { name })}
                        icon={<WsIcon name={acc.visible ? "eye" : "eyeOff"} />}
                        onPress={() => actions.edit((s) => updateAccessory(s, acc.id, { visible: !acc.visible }), undefined, "accessory")}
                      />
                      <IconButton
                        size="xs"
                        variant="quiet"
                        label={t("look.remove", { name })}
                        icon={<WsIcon name="trash" />}
                        onPress={() => {
                          actions.edit((s) => removeAccessory(s, acc.id), undefined, "accessory");
                          if (selected === acc.id) actions.selectAccessory(null);
                        }}
                      />
                    </>
                  )}
                </div>
              </GridListItem>
            );
          })}
        </GridList>
      )}
    </div>
  );
}
