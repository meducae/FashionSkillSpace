"use client";
/**
 * Mobile studio · Edit sheet: the garment's parts as chips (tap one here or on the garment), then the chosen part's
 * fabric and colour. Finish and sheen sit under "More"; tools that need a larger screen are named there.
 */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { DesignState } from "@/contracts/design-state";
import { Button, ColorSwatchButton, Disclosure, Slider } from "@/ui";
import { cx } from "@/ui/cx";
import { canEditScope } from "../controller";
import { resolvePart } from "../data/parts";
import { clearPartFields, setPartFields } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { MaterialGrid, PaletteSwatches } from "../panels/MaterialQuickPick";

const num = (v: number | number[]) => (Array.isArray(v) ? v[0]! : v);

function useShown(): DesignState {
  const { store } = useWorkspace();
  return useStore(store, (s) => s.viewing?.state ?? s.history.present);
}

function PartChips() {
  const t = useTranslations("workspace");
  const { store, lookups, actions } = useWorkspace();
  const shown = useShown();
  const selected = useStore(store, (s) => s.selectedPartId);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);
  if (lookups.parts.length === 0) return <p className="px-4 py-3 text-ui-sm text-ink-3">{t("parts.empty")}</p>;
  return (
    <div ref={listRef} role="group" aria-label={t("tabs.parts")} className="flex shrink-0 gap-2 overflow-x-auto overscroll-x-contain px-4 pt-1 pb-3 [scrollbar-width:none]">
      {lookups.parts.map((part) => {
        const r = resolvePart(part, shown, lookups);
        const active = part.id === selected;
        return (
          <button
            key={part.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              actions.selectPart(active ? null : part.id);
              if (!active) actions.frame();
            }}
            className={cx(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-pill border pr-4 pl-1.5 text-ui-sm whitespace-nowrap outline-none",
              "transition-colors duration-(--a-dur-1) focus-visible:ring-2 focus-visible:ring-focus",
              active ? "border-selection bg-selection/10 text-ink" : "border-line text-ink-2 active:bg-surface-2",
            )}
          >
            <span aria-hidden className="size-8 rounded-pill ring-1 ring-line-strong" style={{ backgroundColor: r.color ?? undefined }} />
            {part.name || part.id}
          </button>
        );
      })}
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 px-4 py-3">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-ui-sm font-medium text-ink-2">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Colours already on this piece (other parts): the quickest way to make a part tonal with the rest. */
function PieceColours({ partId, editable }: { partId: string; editable: boolean }) {
  const t = useTranslations("workspace");
  const { lookups, actions } = useWorkspace();
  const shown = useShown();
  const part = lookups.part(partId);
  if (!part) return null;
  const current = resolvePart(part, shown, lookups);
  const colours = [
    ...new Set(
      lookups.parts
        .filter((p) => p.id !== partId)
        .map((p) => resolvePart(p, shown, lookups).color?.toLowerCase())
        .filter((c): c is string => !!c),
    ),
  ];
  if (colours.length === 0) return null;
  const blocked = current.fabric ? !current.fabric.tintable : false;
  return (
    <div role="group" aria-label={t("mobile.pieceColours")} className="flex flex-wrap items-center gap-2">
      <span className="text-ui-xs text-ink-3">{t("mobile.pieceColours")}</span>
      {colours.map((hex) => (
        <button
          key={hex}
          type="button"
          aria-label={hex}
          aria-pressed={current.color?.toLowerCase() === hex}
          disabled={!editable || blocked}
          onClick={() => actions.edit((s) => setPartFields(s, partId, { color: hex }), undefined, "part")}
          className={cx(
            "size-9 rounded-pill ring-offset-2 ring-offset-surface outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-40",
            current.color?.toLowerCase() === hex ? "ring-2 ring-selection" : "ring-1 ring-line-strong",
          )}
          style={{ backgroundColor: hex }}
        />
      ))}
    </div>
  );
}

function PartEditor({ partId }: { partId: string }) {
  const t = useTranslations("workspace");
  const { boot, lookups, actions, caps, store } = useWorkspace();
  const shown = useShown();
  const viewing = useStore(store, (s) => !!s.viewing);
  const part = lookups.part(partId);
  if (!part) return null;
  const r = resolvePart(part, shown, lookups);
  const editable = canEditScope(caps, "part") && !viewing;
  const tintBlocked = r.fabric ? !r.fabric.tintable : false;
  const identity = boot.brief?.identity;
  const palette = (identity?.palette ?? []).map((color, i) => {
    const name = identity?.paletteNames?.[i];
    return name ? { color, name } : color;
  });
  const set = (patch: Parameters<typeof setPartFields>[2], key?: string) => actions.edit((s) => setPartFields(s, partId, patch), key, "part");

  return (
    <div className="flex flex-col pb-4">
      {!editable && (
        <p className="mx-4 mb-1 flex items-start gap-2 text-ui-xs text-ink-3">
          <WsIcon name="lock" className="mt-0.5 shrink-0" />
          {viewing ? t("mobile.viewingReadOnly") : t("inspector.readOnlyPart")}
        </p>
      )}
      {boot.library.fabrics.length > 0 && (
        <Section title={t("inspector.fabric")}>
          <MaterialGrid partId={partId} editable={editable} />
        </Section>
      )}
      <Section
        title={t("inspector.colour")}
        action={
          editable && r.override.color ? (
            <Button variant="quiet" size="xs" onPress={() => actions.edit((s) => clearPartFields(s, partId, ["color"]), undefined, "part")}>
              {r.fabric ? t("inspector.resetToFabric") : t("inspector.resetToAuthored")}
            </Button>
          ) : null
        }
      >
        <PaletteSwatches partId={partId} editable={editable} />
        <PieceColours partId={partId} editable={editable} />
        {r.color && (
          <ColorSwatchButton
            label={t("mobile.anyColour")}
            value={r.color}
            palette={palette}
            isDisabled={!editable || tintBlocked}
            onChange={(hex: string) => set({ color: hex }, `part:${partId}:color`)}
          />
        )}
        {tintBlocked && <p className="text-ui-xs text-ink-3">{t("inspector.notTintable")}</p>}
      </Section>
      <div className="px-4">
        <Disclosure title={t("inspector.more")}>
          <div className="flex flex-col gap-4 pt-2 pb-1">
            <Slider
              label={t("inspector.roughness")}
              minValue={0}
              maxValue={1}
              step={0.01}
              formatOptions={{ style: "percent" }}
              value={r.roughness ?? 0.5}
              isDisabled={!editable}
              onChange={(v) => set({ roughness: num(v) }, `part:${partId}:roughness`)}
            />
            <Slider
              label={t("inspector.sheen")}
              minValue={0}
              maxValue={1}
              step={0.01}
              formatOptions={{ style: "percent" }}
              value={r.sheen ?? 0}
              isDisabled={!editable}
              onChange={(v) => set({ sheen: num(v) }, `part:${partId}:sheen`)}
            />
            <p className="flex items-start gap-2 text-ui-xs text-ink-3">
              <WsIcon name="info" className="mt-0.5 shrink-0" />
              {t("mobile.desktopOnly")}
            </p>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

export function MobileEdit() {
  const t = useTranslations("workspace");
  const { store } = useWorkspace();
  const { partId } = useStore(store, (s) => ({ partId: s.selectedPartId }), shallowEqual);
  return (
    <div className="flex flex-col">
      <PartChips />
      {partId ? (
        <PartEditor key={partId} partId={partId} />
      ) : (
        <p className="px-4 pb-4 text-ui-sm text-ink-2">{t("mobile.pickPart")}</p>
      )}
    </div>
  );
}
