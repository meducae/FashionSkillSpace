"use client";
/**
 * Mobile studio · Edit sheet: the garment's parts as chips (tap one here or on the garment), then the chosen part's
 * fabric and colour. Finish and sheen sit under "More"; tools that need a larger screen are named there.
 */
import { useTranslations } from "next-intl";
import type { DesignState } from "@/contracts/design-state";
import { Button, ColorSwatchButton, Disclosure, Slider } from "@/ui";
import { canEditScope } from "../controller";
import { resolvePart } from "../data/parts";
import { clearPartFields, setPartFields } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { PartChips } from "../panels/PartChips";
import { ColourRail, FabricRail } from "../panels/Rails";

const num = (v: number | number[]) => (Array.isArray(v) ? v[0]! : v);

function useShown(): DesignState {
  const { store } = useWorkspace();
  return useStore(store, (s) => s.viewing?.state ?? s.history.present);
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 py-3">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-ui-sm font-medium text-ink-2">{title}</h3>
        {action}
      </div>
      {children}
    </section>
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
        <p className="mb-1 flex items-start gap-2 text-ui-xs text-ink-3">
          <WsIcon name="lock" className="mt-0.5 shrink-0" />
          {viewing ? t("mobile.viewingReadOnly") : t("inspector.readOnlyPart")}
        </p>
      )}
      {boot.library.fabrics.length > 0 && (
        <div className="py-3">
          <FabricRail partId={partId} editable={editable} />
        </div>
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
        {/* A fabric with its own colours (an ikat) takes no dye: the hint alone, no colours that would do nothing. */}
        {tintBlocked ? (
          <p className="text-ui-xs text-ink-3">{t("inspector.notTintable")}</p>
        ) : (
          <>
            <ColourRail partId={partId} editable={editable} />
            {r.color && (
              <ColorSwatchButton
                label={t("mobile.anyColour")}
                value={r.color}
                palette={palette}
                isDisabled={!editable}
                onChange={(hex: string) => set({ color: hex }, `part:${partId}:color`)}
              />
            )}
          </>
        )}
      </Section>
      <div>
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
      <PartChips layout="wrap" className="pt-1 pb-3" />
      {partId ? (
        <PartEditor key={partId} partId={partId} />
      ) : (
        <p className="pb-4 text-ui-sm text-ink-2">{t("mobile.pickPart")}</p>
      )}
    </div>
  );
}
