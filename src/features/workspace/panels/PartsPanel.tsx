"use client";
/** Garment parts (glTF material slots) — select ↔ viewport selection, visibility, what changed since the version. */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useDates } from "../ui/dates";
import type { Selection } from "react-aria-components";
import { GridList, GridListItem, IconButton, PanelSection, PropertyList, PropertyRow } from "@/ui";
import { modifiedPartIds, resolvePart } from "../data/parts";
import { setPartVisible } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { Swatch } from "../ui/Swatch";
import { WsIcon } from "../ui/icons";
import { canEditScope } from "../controller";
import { useWorkspace } from "../WorkspaceContext";

export function PartsPanel() {
  const t = useTranslations("workspace");
  const dates = useDates();
  const { store, lookups, actions, boot, caps } = useWorkspace();
  const { shown, base, selected, hovered, viewing } = useStore(
    store,
    (s) => ({
      shown: s.viewing?.state ?? s.history.present,
      base: s.base?.state ?? null,
      selected: s.selectedPartId,
      hovered: s.hoveredPartId,
      viewing: !!s.viewing,
    }),
    shallowEqual,
  );
  const modified = useMemo(() => (viewing ? new Set<string>() : modifiedPartIds(shown, base)), [shown, base, viewing]);
  const parts = lookups.parts;
  const manifest = boot.baseAsset.manifest;
  const canEdit = canEditScope(caps, "part") && !viewing;

  return (
    <div className="flex flex-col">
      <p className="px-3 pt-2 pb-1 text-ui-xs text-ink-3">{t("parts.count", { count: parts.length })}</p>
      {parts.length === 0 ? (
        <p className="px-3 py-4 text-ui-sm text-ink-3">{t("parts.empty")}</p>
      ) : (
        <GridList
          aria-label={t("parts.title")}
          selectionMode="single"
          selectedKeys={selected ? [selected] : []}
          onSelectionChange={(keys: Selection) => {
            const id = keys === "all" ? null : ([...keys][0] as string | undefined);
            actions.selectPart(id ?? null);
          }}
          className="px-1"
        >
          {parts.map((part) => {
            const r = resolvePart(part, shown, lookups);
            const fabricName = r.fabric ? lookups.localized(r.fabric.name) : r.missingFabricId ? t("parts.unknownFabric") : t("parts.authored");
            // Colour set on top of the fabric: show it (by its brief name when it has one).
            const colourNote = r.override.color
              ? (lookups.describeContext(null).colourName?.(r.override.color) ?? r.override.color.toUpperCase())
              : null;
            return (
              <GridListItem key={part.id} id={part.id} textValue={part.name}>
                <div
                  className={`flex min-w-0 flex-1 items-center gap-2.5 py-1 ${hovered === part.id ? "text-ink" : ""}`}
                  onPointerEnter={() => actions.hoverPart(part.id)}
                  onPointerLeave={() => actions.hoverPart(null)}
                >
                  <Swatch color={r.color} thumbnail={r.fabric?.thumbnail} tint={r.fabric?.tintable ?? true} className={r.visible ? "" : "opacity-40"} />
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className={`truncate ${r.visible ? "text-ink" : "text-ink-3"}`}>{part.name || part.id}</span>
                    <span className="truncate text-ui-xs text-ink-3">
                      {fabricName}
                      {colourNote && (
                        <>
                          {" · "}
                          <span className={colourNote.startsWith("#") ? "font-mono" : undefined}>{colourNote}</span>
                        </>
                      )}
                    </span>
                  </span>
                  {modified.has(part.id) && (
                    <span className="size-1.5 shrink-0 rounded-pill bg-ink-2" role="img" aria-label={t("parts.modified")} title={t("parts.modified")} />
                  )}
                  {canEdit && (
                    <IconButton
                      size="xs"
                      variant="quiet"
                      label={r.visible ? t("parts.hide", { name: part.name }) : t("parts.show", { name: part.name })}
                      icon={<WsIcon name={r.visible ? "eye" : "eyeOff"} />}
                      onPress={() => actions.edit((s) => setPartVisible(s, part.id, !r.visible), undefined, "part")}
                    />
                  )}
                </div>
              </GridListItem>
            );
          })}
        </GridList>
      )}

      <PanelSection title={t("parts.asset")} defaultExpanded={false}>
        <PropertyList>
          <PropertyRow label={t("parts.file")} value={boot.baseAsset.name} />
          <PropertyRow
            label={t("parts.dimensions")}
            value={manifest.dimensionsCm.map((n) => dates.number(Math.round(n))).join(" × ") + " cm"}
          />
          <PropertyRow label={t("parts.triangles")} value={dates.number(manifest.triangles)} />
          <PropertyRow label={t("parts.uv")} value={manifest.hasUVs ? t("common.yes") : t("common.no")} />
          <PropertyRow
            label={t("parts.validation")}
            value={t("parts.validationValue", { errors: manifest.validation.errors, warnings: manifest.validation.warnings })}
          />
          {boot.baseAsset.license && (
            <PropertyRow label={t("parts.licence")} value={`${boot.baseAsset.license.license} · ${boot.baseAsset.license.author}`} />
          )}
        </PropertyList>
      </PanelSection>
    </div>
  );
}
