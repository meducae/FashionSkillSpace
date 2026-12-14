"use client";
/**
 * Fabric and colour as swatch rails (UX v3): the library's fabric swatches, each in the part's colour where it takes
 * dye; and colours — the brief's palette (named), then colours already on this piece, the quickest way to go tonal.
 * Used by the phone Edit sheet and the desktop inspector.
 */
import { useTranslations } from "next-intl";
import type { DesignState } from "@/contracts/design-state";
import { SwatchRail, type SwatchItem } from "@/ui";
import { resolvePart } from "../data/parts";
import { applyFabric, clearPartFields, setPartFields } from "../state/edits";
import { useStore } from "../state/store";
import { useWorkspace } from "../WorkspaceContext";

function useShown(): DesignState {
  const { store } = useWorkspace();
  return useStore(store, (s) => s.viewing?.state ?? s.history.present);
}

/** Fabrics as a swipeable rail of the library's swatches, each shown in the part's colour where it takes dye. */
export function FabricRail({ partId, editable }: { partId: string; editable: boolean }) {
  const t = useTranslations("workspace");
  const { boot, lookups, actions } = useWorkspace();
  const shown = useShown();
  const part = lookups.part(partId);
  if (!part) return null;
  const r = resolvePart(part, shown, lookups);
  const items: SwatchItem[] = [
    { id: "__authored", name: t("parts.authored"), color: part.baseColor ?? null, isDisabled: !editable },
    ...boot.library.fabrics.map((f) => ({
      id: f.id,
      name: lookups.localized(f.name),
      src: f.thumbnail || null,
      color: f.thumbnail ? null : f.defaults.color,
      tint: f.tintable ? (r.override.color ?? null) : null,
      isDisabled: !editable,
    })),
  ];
  return (
    <SwatchRail
      label={t("inspector.fabric")}
      items={items}
      selectedKey={r.override.material ?? "__authored"}
      showNames
      nameLines={3}
      onSelectionChange={(id) => {
        if (!editable || id === (r.override.material ?? "__authored")) return;
        if (id === "__authored") actions.edit((s) => clearPartFields(s, partId, ["material"]), undefined, "part");
        else {
          const fabric = lookups.fabric(id);
          if (fabric) actions.edit((s) => applyFabric(s, [partId], fabric), undefined, "part");
        }
      }}
    />
  );
}

/** Colours: the brief's palette (named), then colours already on this piece — the quickest way to go tonal. */
export function ColourRail({ partId, editable }: { partId: string; editable: boolean }) {
  const t = useTranslations("workspace");
  const { boot, lookups, actions } = useWorkspace();
  const shown = useShown();
  const part = lookups.part(partId);
  if (!part) return null;
  const r = resolvePart(part, shown, lookups);
  const blocked = !editable || (r.fabric ? !r.fabric.tintable : false);
  const identity = boot.brief?.identity;
  const seen = new Set<string>();
  const items: SwatchItem[] = [];
  (identity?.palette ?? []).forEach((hex, i) => {
    const id = hex.toLowerCase();
    if (seen.has(id)) return;
    seen.add(id);
    items.push({ id, name: identity?.paletteNames?.[i] ?? hex.toUpperCase(), color: id, isDisabled: blocked });
  });
  for (const p of lookups.parts) {
    const c = resolvePart(p, shown, lookups).color?.toLowerCase();
    if (!c || seen.has(c)) continue;
    seen.add(c);
    items.push({ id: c, name: c.toUpperCase(), meta: t("mobile.pieceColours"), color: c, isDisabled: blocked });
  }
  if (items.length === 0) return null;
  const current = r.color?.toLowerCase() ?? null;
  return (
    <SwatchRail
      label={t("inspector.colour")}
      labelHidden
      items={items}
      selectedKey={current && seen.has(current) ? current : null}
      size="sm"
      onSelectionChange={(hex) => {
        if (!blocked && hex !== current) actions.edit((s) => setPartFields(s, partId, { color: hex }), undefined, "part");
      }}
    />
  );
}
