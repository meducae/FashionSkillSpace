"use client";
/** Garment parts (glTF material slots) — select ↔ viewport selection, visibility, what changed since the version. */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useDates } from "../ui/dates";
import type { Selection } from "react-aria-components";
import { Button, GridList, GridListItem, IconButton, PanelSection, PropertyList, PropertyRow } from "@/ui";
import { modifiedPartIds, resolvePart } from "../data/parts";
import { setPartVisible } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { cx } from "@/ui/cx";
import { Swatch } from "../ui/Swatch";
import { WsIcon } from "../ui/icons";
import { canEditScope } from "../controller";
import { useWorkspace } from "../WorkspaceContext";
import { useGarmentReportText } from "../dialogs/GarmentDialog";

export function PartsPanel() {
  const t = useTranslations("workspace");
  const dates = useDates();
  const { store, lookups, actions, boot, caps } = useWorkspace();
  const { shown, base, selected, hovered, viewing, garmentReport } = useStore(
    store,
    (s) => ({
      shown: s.viewing?.state ?? s.history.present,
      base: s.base?.state ?? null,
      selected: s.selectedPartId,
      hovered: s.hoveredPartId,
      viewing: !!s.viewing,
      garmentReport: s.garmentReport,
    }),
    shallowEqual,
  );
  const modified = useMemo(() => (viewing ? new Set<string>() : modifiedPartIds(shown, base)), [shown, base, viewing]);
  const parts = lookups.parts;
  const manifest = boot.baseAsset.manifest;
  const canEdit = canEditScope(caps, "part") && !viewing;

  const canUpdateGarment = caps.has("design.version") && caps.has("asset.import") && !boot.isFixture;

  return (
    <div className="flex flex-col">
      {garmentReport && <GarmentNotice />}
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
          className="px-2 pt-2"
        >
          {parts.map((part) => {
            const r = resolvePart(part, shown, lookups);
            const fabricName = r.fabric ? lookups.localized(r.fabric.name) : r.missingFabricId ? t("parts.unknownFabric") : t("parts.authored");
            // A colour from the brief's palette is named; any other colour speaks through the swatch.
            const colourNote = r.override.color ? (lookups.describeContext(null).colourName?.(r.override.color) ?? null) : null;
            return (
              <GridListItem key={part.id} id={part.id} textValue={part.name}>
                <div
                  className={`flex min-w-0 flex-1 items-center gap-2.5 py-1 ${hovered === part.id ? "text-ink" : ""}`}
                  onPointerEnter={() => actions.hoverPart(part.id)}
                  onPointerLeave={() => actions.hoverPart(null)}
                >
                  <Swatch
                    color={r.color}
                    thumbnail={r.fabric?.thumbnail}
                    tint={r.fabric?.tintable ?? true}
                    size={32}
                    className={cx("rounded-control", !r.visible && "opacity-40")}
                  />
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className={`truncate ${r.visible ? "text-ink" : "text-ink-3"}`}>{part.name || part.id}</span>
                    <span className="truncate text-ui-xs text-ink-3">
                      {fabricName}
                      {colourNote && (
                        <>
                          {" · "}
                          {colourNote}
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
        {canUpdateGarment && (
          <div className="px-3 pt-1 pb-3">
            <Button variant="secondary" size="xs" onPress={() => actions.openDialog({ kind: "garment" })}>
              {t("garment.open")}
            </Button>
          </div>
        )}
      </PanelSection>
    </div>
  );
}

/** The last "Update garment file" result, once, until dismissed (names of new and removed parts on a second line). */
function GarmentNotice() {
  const t = useTranslations("workspace");
  const { store } = useWorkspace();
  const report = useStore(store, (s) => s.garmentReport);
  const text = useGarmentReportText();
  if (!report) return null;
  return (
    <div role="status" className="mx-2 mt-2 flex items-start gap-2 rounded-control bg-surface-2 px-3 py-2 text-ui-sm">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-ink">{text(report)}</p>
        {(report.added.length > 0 || report.removed.length > 0) && (
          <p className="text-ui-xs text-ink-3">
            {[
              report.added.length > 0 ? t("garment.addedNames", { names: report.added.join(", ") }) : null,
              report.removed.length > 0 ? t("garment.removedNames", { names: report.removed.join(", ") }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {report.repin > 0 && <p className="text-ui-xs text-warning">{t("garment.repin", { count: report.repin })}</p>}
      </div>
      <IconButton size="xs" variant="quiet" label={t("garment.dismiss")} icon={<WsIcon name="close" />} onPress={() => store.set({ garmentReport: null })} />
    </div>
  );
}

