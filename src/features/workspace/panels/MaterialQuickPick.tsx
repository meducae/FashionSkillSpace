"use client";
/**
 * Materials, visually: fabric tiles (the library's rendered swatches) and the brief's colour palette as swatches.
 * Used by the inspector and by the toolbar's materials popover. Applying a fabric keeps a dyeable colour (D-uiws-6).
 */
import { useTranslations } from "next-intl";
import type { Selection } from "react-aria-components";
import { GridList, GridListItem } from "@/ui";
import { cx } from "@/ui/cx";
import { resolvePart } from "../data/parts";
import { applyFabric, clearPartFields, setPartFields } from "../state/edits";
import { useStore } from "../state/store";
import { Swatch } from "../ui/Swatch";
import { useWorkspace } from "../WorkspaceContext";

export function MaterialGrid({ partId, editable }: { partId: string; editable: boolean }) {
  const t = useTranslations("workspace");
  const { boot, lookups, actions, store } = useWorkspace();
  const shown = useStore(store, (s) => s.viewing?.state ?? s.history.present);
  const part = lookups.part(partId);
  if (!part) return null;
  const r = resolvePart(part, shown, lookups);
  const fabrics = boot.library.fabrics;
  if (fabrics.length === 0) return null;
  const selected = r.override.material ?? "__authored";

  return (
    <GridList
      aria-label={t("inspector.fabric")}
      layout="grid"
      selectionMode="single"
      disallowEmptySelection
      disabledKeys={editable ? [] : ["__authored", ...fabrics.map((f) => f.id)]}
      selectedKeys={[selected]}
      onSelectionChange={(keys: Selection) => {
        const id = keys === "all" ? null : ([...keys][0] as string | undefined);
        if (!id || id === selected) return;
        if (id === "__authored") actions.edit((s) => clearPartFields(s, partId, ["material"]), undefined, "part");
        else {
          const fabric = lookups.fabric(id);
          if (fabric) actions.edit((s) => applyFabric(s, [partId], fabric), undefined, "part");
        }
      }}
      className="grid grid-cols-4 gap-1.5"
    >
      <GridListItem id="__authored" textValue={t("parts.authored")}>
        <span className="flex w-full flex-col items-center gap-1">
          <Swatch color={part.baseColor} size={44} className={cx("rounded-[var(--radius-control,10px)]", selected === "__authored" && "ring-2 ring-selection")} />
          <span className="w-full truncate text-center text-ui-xs text-ink-3">{t("parts.authored")}</span>
        </span>
      </GridListItem>
      {fabrics.map((f) => (
        <GridListItem key={f.id} id={f.id} textValue={lookups.localized(f.name)}>
          <span className="flex w-full flex-col items-center gap-1" title={lookups.localized(f.name)}>
            <Swatch
              thumbnail={f.thumbnail || null}
              color={f.thumbnail ? (f.tintable ? r.override.color : null) : f.defaults.color}
              tint={f.tintable}
              size={44}
              className={cx("rounded-[var(--radius-control,10px)]", selected === f.id && "ring-2 ring-selection")}
            />
            <span className="w-full truncate text-center text-ui-xs text-ink-2">{lookups.localized(f.name)}</span>
          </span>
        </GridListItem>
      ))}
    </GridList>
  );
}

/** The brief's palette as swatches (named when the brief names its colours). */
export function PaletteSwatches({ partId, editable }: { partId: string; editable: boolean }) {
  const t = useTranslations("workspace");
  const { boot, lookups, actions, store } = useWorkspace();
  const shown = useStore(store, (s) => s.viewing?.state ?? s.history.present);
  const identity = boot.brief?.identity;
  const part = lookups.part(partId);
  if (!identity || identity.palette.length === 0 || !part) return null;
  const r = resolvePart(part, shown, lookups);
  const current = r.color?.toLowerCase();
  const tintBlocked = r.fabric ? !r.fabric.tintable : false;

  return (
    <div role="group" aria-label={t("inspector.palette", { brand: boot.brief?.brand.name ?? "" })} className="flex flex-wrap gap-1.5">
      {identity.palette.map((hex, i) => {
        const name = identity.paletteNames?.[i] ?? hex.toUpperCase();
        const active = current === hex.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            aria-label={name}
            aria-pressed={active}
            title={name}
            disabled={!editable || tintBlocked}
            onClick={() => actions.edit((s) => setPartFields(s, partId, { color: hex.toLowerCase() }), undefined, "part")}
            className={cx(
              "size-7 rounded-pill ring-offset-2 ring-offset-surface transition-shadow duration-(--a-dur-1) outline-none",
              "focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-40",
              active ? "ring-2 ring-selection" : "ring-1 ring-line-strong hover:ring-ink-3",
            )}
            style={{ backgroundColor: hex }}
          />
        );
      })}
    </div>
  );
}

/** Toolbar popover: fabric tiles + the brief's palette for the selected part. */
export function MaterialQuickPick({ partId }: { partId: string }) {
  return (
    <div className="flex flex-col gap-3">
      <MaterialGrid partId={partId} editable />
      <PaletteSwatches partId={partId} editable />
    </div>
  );
}
