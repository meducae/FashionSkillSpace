"use client";
/**
 * The library: fabrics (apply to the selected part), accessories (add to the look), garments (start a new piece).
 * Every item carries its licence and source; nothing here is decorative.
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import type { Key } from "react-aria-components";
import { FABRIC_CATEGORIES } from "@/contracts/asset";
import {
  Dialog,
  DialogTrigger,
  EmptyState,
  GridList,
  GridListItem,
  IconButton,
  Popover,
  PropertyList,
  PropertyRow,
  SearchField,
  Select,
  SelectItem,
  ToggleButton,
  ToggleButtonGroup,
} from "@/ui";
import type { LibraryFabric, LibraryItem } from "../data/types";
import { addAccessory, applyFabric, defaultAccessoryTransform, nextAccessoryId } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { Swatch } from "../ui/Swatch";
import { WsIcon } from "../ui/icons";
import { canEditScope } from "../controller";
import { useWorkspace } from "../WorkspaceContext";

type Kind = "fabrics" | "accessories" | "garments";

function Licence({ item }: { item: { license: LibraryFabric["license"] } }) {
  const t = useTranslations("workspace");
  return (
    <PropertyList>
      <PropertyRow label={t("library.source")} value={item.license.title} />
      <PropertyRow label={t("library.author")} value={item.license.author} />
      <PropertyRow label={t("library.licence")} value={item.license.license} />
      {item.license.attribution && <PropertyRow label={t("library.attribution")} value={item.license.attribution} />}
    </PropertyList>
  );
}

function FabricInfo({ fabric }: { fabric: LibraryFabric }) {
  const t = useTranslations("workspace");
  const { lookups } = useWorkspace();
  return (
    <DialogTrigger>
      <IconButton size="xs" variant="quiet" label={t("library.details", { name: lookups.localized(fabric.name) })} icon={<WsIcon name="more" />} />
      <Popover placement="end top">
        <Dialog title={lookups.localized(fabric.name)} className="w-72">
          <div className="flex flex-col gap-3 text-ui-sm">
            <Swatch thumbnail={fabric.thumbnail} size={120} />
            <p className="text-ink-2">{lookups.localized(fabric.description)}</p>
            <PropertyList>
              <PropertyRow label={t("library.category")} value={t(`fabricCategory.${fabric.category}`)} />
              <PropertyRow label={t("library.tile")} value={`${fabric.tileSizeCm} cm`} />
              <PropertyRow label={t("library.tintable")} value={fabric.tintable ? t("common.yes") : t("common.no")} />
            </PropertyList>
            <Licence item={fabric} />
            <p className="text-ui-xs text-ink-3">{t("library.visualOnly")}</p>
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/** `only`: one kind, without the switcher (the Accessories tab's "Add" shows only accessories). */
export function LibraryPanel({ only }: { only?: Kind } = {}) {
  const t = useTranslations("workspace");
  const router = useRouter();
  const { boot, store, lookups, actions, caps } = useWorkspace();
  const [kindState, setKind] = useState<Kind>(only ?? "fabrics");
  const kind = only ?? kindState;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const { selectedPartId, viewing } = useStore(store, (s) => ({ selectedPartId: s.selectedPartId, viewing: !!s.viewing }), shallowEqual);
  const lib = boot.library;

  const q = query.trim().toLocaleLowerCase();
  const matches = (name: { en: string; uz: string; ru: string }, extra: string) =>
    !q || [name.en, name.uz, name.ru, extra].some((s) => s.toLocaleLowerCase().includes(q));

  const fabrics = useMemo(
    () => lib.fabrics.filter((f) => (category === "all" || f.category === category) && matches(f.name, f.category)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lib.fabrics, category, q],
  );
  const accessories = useMemo(() => lib.accessories.filter((a) => matches(a.name, a.category)), // eslint-disable-next-line react-hooks/exhaustive-deps
  [lib.accessories, q]);
  const garments = useMemo(() => lib.garments.filter((g) => matches(g.name, g.category)), // eslint-disable-next-line react-hooks/exhaustive-deps
  [lib.garments, q]);
  const presentCategories = useMemo(() => FABRIC_CATEGORIES.filter((c) => lib.fabrics.some((f) => f.category === c)), [lib.fabrics]);

  const selectedPart = selectedPartId ? lookups.part(selectedPartId) : undefined;
  const canApplyFabric = canEditScope(caps, "part") && !viewing;
  const canCompose = canEditScope(caps, "accessory") && !viewing;

  function applyFabricKey(key: Key) {
    const fabric = lookups.fabric(String(key));
    if (!fabric || !canApplyFabric) return;
    if (!selectedPartId) {
      actions.setLeftTab("parts");
      return;
    }
    actions.edit((s) => applyFabric(s, [selectedPartId], fabric), undefined, "part");
  }

  function addAccessoryKey(key: Key) {
    const item = lib.accessories.find((a) => a.id === String(key));
    if (!item?.asset || !canCompose) return;
    actions.edit((s) => {
      const garment = boot.baseAsset.manifest.bounds;
      const transform = defaultAccessoryTransform(garment, item.bounds, s.accessories, (placed) => {
        const other = lookups.libraryItemByAssetId(placed.assetId);
        return other ? other.bounds : null;
      });
      return addAccessory(s, {
        id: nextAccessoryId(s),
        assetId: item.asset!.id,
        blobHash: item.asset!.blobHash,
        transform,
        parts: {},
        visible: true,
      });
    }, undefined, "accessory");
    actions.setLeftTab("look");
  }

  if (lib.error || (lib.fabrics.length === 0 && lib.garments.length === 0 && lib.accessories.length === 0)) {
    return (
      <EmptyState
        size="compact"
        title={t("library.emptyTitle")}
        description={lib.error === "invalid" ? t("library.invalid") : t("library.missing")}
      />
    );
  }

  const renderItem = (item: LibraryItem, hint: string) => (
    <GridListItem key={item.id} id={item.id} textValue={lookups.localized(item.name)} isDisabled={!item.asset && kind === "accessories"}>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Swatch thumbnail={item.thumbnail} size={36} />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-ink">{lookups.localized(item.name)}</span>
          <span className="truncate text-ui-xs text-ink-3">{item.asset || kind === "garments" ? hint : t("library.notImported")}</span>
        </span>
      </div>
    </GridListItem>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b border-line p-2">
        {!only && (
        <ToggleButtonGroup
          aria-label={t("library.kind")}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[kind]}
          onSelectionChange={(keys) => {
            const k = [...keys][0] as Kind | undefined;
            if (k) setKind(k);
          }}
        >
          <ToggleButton id="fabrics" size="xs">{t("library.fabrics")}</ToggleButton>
          <ToggleButton id="accessories" size="xs">{t("library.accessories")}</ToggleButton>
          <ToggleButton id="garments" size="xs">{t("library.garments")}</ToggleButton>
        </ToggleButtonGroup>
        )}
        <SearchField aria-label={t("library.search")} placeholder={t("library.search")} value={query} onChange={setQuery} />
        {kind === "fabrics" && presentCategories.length > 1 && (
          <Select aria-label={t("library.category")} selectedKey={category} onSelectionChange={(k) => setCategory(String(k))}>
            <SelectItem id="all">{t("library.allCategories")}</SelectItem>
            {presentCategories.map((c) => (
              <SelectItem key={c} id={c}>
                {t(`fabricCategory.${c}`)}
              </SelectItem>
            ))}
          </Select>
        )}
        {kind === "fabrics" && canApplyFabric && (
          <p className="text-ui-xs text-ink-3" aria-live="polite">
            {selectedPart ? t("library.applyTo", { part: selectedPart.name }) : t("library.selectPartFirst")}
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1">
        {kind === "fabrics" &&
          (fabrics.length === 0 ? (
            <EmptyState size="compact" title={t("library.noResults")} />
          ) : (
            <GridList
              aria-label={t("library.fabrics")}
              layout="grid"
              onAction={applyFabricKey}
              className="grid grid-cols-2 gap-1"
            >
              {fabrics.map((f) => (
                <GridListItem key={f.id} id={f.id} textValue={lookups.localized(f.name)}>
                  <div className="flex w-full min-w-0 flex-col gap-1">
                    <Swatch thumbnail={f.thumbnail} size={999} className="aspect-square h-auto! w-full!" />
                    <div className="flex min-w-0 items-center gap-1">
                      <span className="min-w-0 flex-1 truncate text-ui-xs text-ink">{lookups.localized(f.name)}</span>
                      <FabricInfo fabric={f} />
                    </div>
                  </div>
                </GridListItem>
              ))}
            </GridList>
          ))}
        {kind === "accessories" &&
          (accessories.length === 0 ? (
            <EmptyState size="compact" title={t("library.noResults")} />
          ) : (
            <GridList aria-label={t("library.accessories")} onAction={addAccessoryKey}>
              {accessories.map((a) => renderItem(a, canCompose ? t("library.addToLook") : a.category))}
            </GridList>
          ))}
        {kind === "garments" &&
          (garments.length === 0 ? (
            <EmptyState size="compact" title={t("library.noResults")} />
          ) : (
            <GridList
              aria-label={t("library.garments")}
              onAction={(key) => {
                // A new piece from this garment, in the garment builder (UX v3, D-022).
                if (caps.has("design.create"))
                  router.push(`/create?garment=${encodeURIComponent(String(key))}&project=${encodeURIComponent(boot.project.id)}`);
              }}
            >
              {garments.map((g) => renderItem(g, caps.has("design.create") ? t("library.startPiece") : g.category))}
            </GridList>
          ))}
      </div>
    </div>
  );
}
